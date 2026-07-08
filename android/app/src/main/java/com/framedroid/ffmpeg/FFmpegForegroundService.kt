package com.framedroid.ffmpeg

import android.app.*
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import android.util.Log
import androidx.core.app.NotificationCompat

/**
 * FFmpegForegroundService — Keeps long-running FFmpeg jobs alive.
 *
 * Android's Doze/App Standby will kill background processes.
 * A foreground service with a persistent notification bypasses this correctly.
 *
 * Usage (from JS/native module):
 *   Intent(context, FFmpegForegroundService::class.java).also {
 *     it.action = ACTION_START
 *     it.putExtra(KEY_JOB_ID, jobId)
 *     startForegroundService(it)
 *   }
 */
class FFmpegForegroundService : Service() {

    companion object {
        const val TAG = "FFmpegForegroundService"
        const val CHANNEL_ID = "framedroid_processing"
        const val NOTIFICATION_ID = 1001
        const val ACTION_START = "com.framedroid.ffmpeg.START"
        const val ACTION_STOP = "com.framedroid.ffmpeg.STOP"
        const val ACTION_UPDATE_PROGRESS = "com.framedroid.ffmpeg.PROGRESS"
        const val KEY_JOB_ID = "jobId"
        const val KEY_PROGRESS = "progress"
        const val KEY_TASK = "task"
    }

    private var wakeLock: PowerManager.WakeLock? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
        acquireWakeLock()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_START -> {
                val jobId = intent.getStringExtra(KEY_JOB_ID) ?: "unknown"
                Log.d(TAG, "Starting foreground service for job: $jobId")
                startForeground(NOTIFICATION_ID, buildNotification("Processing…", 0))
            }
            ACTION_UPDATE_PROGRESS -> {
                val progress = intent.getFloatExtra(KEY_PROGRESS, 0f)
                val task = intent.getStringExtra(KEY_TASK) ?: "Processing…"
                updateNotification(task, (progress * 100).toInt())
            }
            ACTION_STOP -> {
                Log.d(TAG, "Stopping foreground service")
                stopForeground(STOP_FOREGROUND_REMOVE)
                stopSelf()
            }
        }
        return START_STICKY
    }

    override fun onDestroy() {
        super.onDestroy()
        releaseWakeLock()
    }

    private fun buildNotification(task: String, progress: Int): Notification {
        // Cancel action intent
        val cancelIntent = Intent(this, FFmpegForegroundService::class.java).apply {
            action = ACTION_STOP
        }
        val cancelPendingIntent = PendingIntent.getService(
            this, 0, cancelIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        // Open app intent
        val openIntent = packageManager.getLaunchIntentForPackage(packageName)
        val openPendingIntent = PendingIntent.getActivity(
            this, 0, openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("FrameDroid — Converting")
            .setContentText(task)
            .setSmallIcon(android.R.drawable.ic_media_play)
            .setProgress(100, progress, progress == 0)
            .setContentIntent(openPendingIntent)
            .addAction(
                android.R.drawable.ic_delete,
                "Cancel",
                cancelPendingIntent
            )
            .setOngoing(true)
            .setSilent(true)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .build()
    }

    private fun updateNotification(task: String, progress: Int) {
        val notificationManager = getSystemService(NOTIFICATION_SERVICE) as NotificationManager
        notificationManager.notify(NOTIFICATION_ID, buildNotification(task, progress))
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "FrameDroid Processing",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Shown while converting or splitting media files"
                setShowBadge(false)
                enableVibration(false)
                setSound(null, null)
            }
            val notificationManager = getSystemService(NOTIFICATION_SERVICE) as NotificationManager
            notificationManager.createNotificationChannel(channel)
        }
    }

    private fun acquireWakeLock() {
        val powerManager = getSystemService(Context.POWER_SERVICE) as PowerManager
        wakeLock = powerManager.newWakeLock(
            PowerManager.PARTIAL_WAKE_LOCK,
            "FrameDroid:FFmpegProcessing"
        ).also { it.acquire(60 * 60 * 1000L /* 1 hour max */) }
        Log.d(TAG, "WakeLock acquired")
    }

    private fun releaseWakeLock() {
        wakeLock?.let {
            if (it.isHeld) {
                it.release()
                Log.d(TAG, "WakeLock released")
            }
        }
        wakeLock = null
    }
}
