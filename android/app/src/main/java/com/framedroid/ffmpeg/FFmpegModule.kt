package com.framedroid.ffmpeg

import android.content.Context
import android.util.Log
import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule
import kotlinx.coroutines.*
import java.io.BufferedReader
import java.io.File
import java.io.InputStreamReader
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger

/**
 * FFmpegModule — React Native Native Module (New Architecture / TurboModule ready)
 *
 * Wraps the system-installed or bundled FFmpeg binary and exposes:
 * - executeJob(spec)  → runs an FFmpeg job with progress reporting
 * - cancelJob(jobId)  → kills the running process
 * - probeFile(path)   → returns JSON from ffprobe
 *
 * Progress events are emitted as RN DeviceEventEmitter events:
 * - ffmpeg-progress: { jobId, progress, currentTask, estimatedSecondsRemaining }
 * - ffmpeg-completed: { jobId, outputPath, durationMs }
 * - ffmpeg-error: { jobId, error }
 * - ffmpeg-cancelled: { jobId }
 *
 * This module dispatches work to a background coroutine scope backed by
 * Dispatchers.IO so the JS thread is never blocked.
 */
class FFmpegModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    companion object {
        const val TAG = "FFmpegModule"
        const val NAME = "FFmpegModule"
        private const val EVENT_PROGRESS = "ffmpeg-progress"
        private const val EVENT_COMPLETED = "ffmpeg-completed"
        private const val EVENT_ERROR = "ffmpeg-error"
        private const val EVENT_CANCELLED = "ffmpeg-cancelled"
    }

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val runningJobs = ConcurrentHashMap<String, Process>()

    override fun getName(): String = NAME

    override fun getConstants(): Map<String, Any> = mapOf(
        "VERSION" to "1.0.0",
        "MAX_CONCURRENT_JOBS" to 1
    )

    // ── Public JS-accessible Methods ────────────────────────────────────

    @ReactMethod
    fun executeJob(spec: ReadableMap, promise: Promise) {
        val jobId = spec.getString("jobId") ?: run {
            promise.reject("INVALID_SPEC", "Missing jobId in job spec")
            return
        }
        val ffmpegArgs = spec.getArray("ffmpegArgs")?.toArrayList()?.map { it.toString() } ?: run {
            promise.reject("INVALID_SPEC", "Missing ffmpegArgs in job spec")
            return
        }
        val durationSeconds = if (spec.hasKey("durationSeconds")) spec.getDouble("durationSeconds") else 0.0
        val startTime = System.currentTimeMillis()

        scope.launch {
            try {
                val cmd = mutableListOf(findFfmpegBinary()) + ffmpegArgs
                Log.d(TAG, "[$jobId] Launching: ${cmd.joinToString(" ")}") 
                
                val process = ProcessBuilder(cmd)
                    .redirectErrorStream(false)
                    .start()

                runningJobs[jobId] = process

                // Parse stderr for progress
                val stderrReader = BufferedReader(InputStreamReader(process.errorStream))
                val progressJob = launch {
                    parseFFmpegProgress(jobId, stderrReader, durationSeconds, startTime)
                }

                val exitCode = process.waitFor()
                progressJob.cancelAndJoin()
                runningJobs.remove(jobId)

                val durationMs = System.currentTimeMillis() - startTime

                if (exitCode == 0) {
                    val outputPath = spec.getString("outputPath") ?: ""
                    sendEvent(EVENT_COMPLETED, Arguments.createMap().apply {
                        putString("jobId", jobId)
                        putString("outputPath", outputPath)
                        putDouble("durationMs", durationMs.toDouble())
                    })
                    promise.resolve(Arguments.createMap().apply {
                        putBoolean("success", true)
                        putString("outputPath", outputPath)
                        putDouble("durationMs", durationMs.toDouble())
                    })
                } else {
                    val error = "FFmpeg exited with code $exitCode"
                    sendEvent(EVENT_ERROR, Arguments.createMap().apply {
                        putString("jobId", jobId)
                        putString("error", error)
                    })
                    promise.reject("FFMPEG_ERROR", error)
                }
            } catch (e: CancellationException) {
                runningJobs.remove(jobId)
                sendEvent(EVENT_CANCELLED, Arguments.createMap().apply {
                    putString("jobId", jobId)
                })
                promise.reject("CANCELLED", "Job was cancelled")
            } catch (e: Exception) {
                Log.e(TAG, "[$jobId] Error: ${e.message}", e)
                runningJobs.remove(jobId)
                sendEvent(EVENT_ERROR, Arguments.createMap().apply {
                    putString("jobId", jobId)
                    putString("error", e.message ?: "Unknown error")
                })
                promise.reject("FFMPEG_EXCEPTION", e.message ?: "Unknown error", e)
            }
        }
    }

    @ReactMethod
    fun cancelJob(jobId: String, promise: Promise) {
        val process = runningJobs.remove(jobId)
        if (process != null) {
            process.destroyForcibly()
            sendEvent(EVENT_CANCELLED, Arguments.createMap().apply {
                putString("jobId", jobId)
            })
            promise.resolve(true)
        } else {
            promise.resolve(false) // not running, silently succeed
        }
    }

    @ReactMethod
    fun probeFile(filePath: String, promise: Promise) {
        scope.launch {
            try {
                val ffprobePath = findFfprobeBinary()
                val cmd = listOf(
                    ffprobePath,
                    "-v", "quiet",
                    "-print_format", "json",
                    "-show_format",
                    "-show_streams",
                    filePath
                )
                val process = ProcessBuilder(cmd).redirectErrorStream(false).start()
                val output = process.inputStream.bufferedReader().readText()
                val exitCode = process.waitFor()
                if (exitCode == 0) {
                    promise.resolve(output)
                } else {
                    promise.reject("PROBE_ERROR", "ffprobe exited with $exitCode")
                }
            } catch (e: Exception) {
                promise.reject("PROBE_EXCEPTION", e.message ?: "Unknown error", e)
            }
        }
    }

    @ReactMethod
    fun getDeviceCapabilities(promise: Promise) {
        scope.launch {
            try {
                val caps = Arguments.createMap().apply {
                    putBoolean("hasH264HWEncode", checkMediaCodecSupport("video/avc", isEncoder = true))
                    putBoolean("hasH265HWEncode", checkMediaCodecSupport("video/hevc", isEncoder = true))
                    putBoolean("hasVP9HWDecode", checkMediaCodecSupport("video/x-vnd.on2.vp9", isEncoder = false))
                    putString("cpuAbi", android.os.Build.SUPPORTED_ABIS.firstOrNull() ?: "unknown")
                    val totalRam = getTotalRam()
                    putDouble("totalRamMB", totalRam.toDouble())
                    putBoolean("isLowRamDevice", totalRam < 3000)
                }
                promise.resolve(caps)
            } catch (e: Exception) {
                promise.reject("CAPS_ERROR", e.message ?: "Unknown", e)
            }
        }
    }

    // ── Helper Methods ──────────────────────────────────────────────────

    private fun parseFFmpegProgress(
        jobId: String,
        reader: BufferedReader,
        durationSeconds: Double,
        startTime: Long
    ) {
        var currentTimeSeconds = 0.0
        var lastProgressSent = 0.0

        try {
            reader.forEachLine { line ->
                // Parse time= field from FFmpeg stderr output
                val timeMatch = Regex("time=(\\d{2}):(\\d{2}):(\\d{2}\\.\\d+)").find(line)
                if (timeMatch != null) {
                    val (h, m, s) = timeMatch.destructured
                    currentTimeSeconds = h.toDouble() * 3600 + m.toDouble() * 60 + s.toDouble()
                    val progress = if (durationSeconds > 0) {
                        (currentTimeSeconds / durationSeconds).coerceIn(0.0, 1.0)
                    } else 0.0

                    // Throttle to avoid flooding JS bridge (max 10 updates/sec)
                    if (progress - lastProgressSent >= 0.01 || progress >= 0.99) {
                        lastProgressSent = progress
                        val elapsed = (System.currentTimeMillis() - startTime) / 1000.0
                        val estimatedTotal = if (progress > 0) elapsed / progress else 0.0
                        val remaining = (estimatedTotal - elapsed).coerceAtLeast(0.0)

                        val currentTask = extractCurrentTask(line)
                        sendEvent(EVENT_PROGRESS, Arguments.createMap().apply {
                            putString("jobId", jobId)
                            putDouble("progress", progress)
                            putString("currentTask", currentTask)
                            putDouble("estimatedSecondsRemaining", remaining)
                        })
                    }
                }
                Log.v(TAG, "[$jobId] ffmpeg: $line")
            }
        } catch (e: Exception) {
            Log.w(TAG, "[$jobId] Error parsing progress: ${e.message}")
        }
    }

    private fun extractCurrentTask(line: String): String {
        return when {
            line.contains("video:") -> "Encoding video…"
            line.contains("audio:") -> "Encoding audio…"
            line.contains("muxing") -> "Muxing streams…"
            line.contains("frame=") -> "Processing frames…"
            else -> "Processing…"
        }
    }

    private fun findFfmpegBinary(): String {
        // Check bundled binary in jniLibs first, then fall back to system PATH
        val bundled = File(reactApplicationContext.applicationInfo.nativeLibraryDir, "libffmpeg.so")
        if (bundled.exists() && bundled.canExecute()) return bundled.absolutePath
        
        // Try app-private binary (extracted at install)
        val privateBin = File(reactApplicationContext.filesDir, "ffmpeg")
        if (privateBin.exists() && privateBin.canExecute()) return privateBin.absolutePath
        
        return "ffmpeg" // rely on PATH (development/testing)
    }

    private fun findFfprobeBinary(): String {
        val privateBin = File(reactApplicationContext.filesDir, "ffprobe")
        if (privateBin.exists() && privateBin.canExecute()) return privateBin.absolutePath
        return "ffprobe"
    }

    private fun checkMediaCodecSupport(mimeType: String, isEncoder: Boolean): Boolean {
        return try {
            val list = android.media.MediaCodecList(android.media.MediaCodecList.ALL_CODECS)
            list.codecInfos.any { info ->
                info.isEncoder == isEncoder && info.supportedTypes.any { it.equals(mimeType, ignoreCase = true) }
            }
        } catch (e: Exception) { false }
    }

    private fun getTotalRam(): Long {
        return try {
            val activityManager = reactApplicationContext.getSystemService(Context.ACTIVITY_SERVICE) as android.app.ActivityManager
            val info = android.app.ActivityManager.MemoryInfo()
            activityManager.getMemoryInfo(info)
            info.totalMem / (1024 * 1024) // MB
        } catch (e: Exception) { 0L }
    }

    private fun sendEvent(eventName: String, params: WritableMap) {
        reactApplicationContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            ?.emit(eventName, params)
    }

    @ReactMethod
    fun addListener(eventName: String) { /* Required for NativeEventEmitter */ }

    @ReactMethod
    fun removeListeners(count: Int) { /* Required for NativeEventEmitter */ }

    override fun onCatalystInstanceDestroy() {
        super.onCatalystInstanceDestroy()
        scope.cancel()
        runningJobs.values.forEach { it.destroyForcibly() }
        runningJobs.clear()
    }
}
