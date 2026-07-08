package com.framedroid.storage

import android.content.ContentValues
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Log
import com.facebook.react.bridge.*
import kotlinx.coroutines.*
import java.io.*

/**
 * StorageModule — Handles SAF content URI resolution, file copying to cache,
 * and writing outputs to MediaStore (gallery-visible).
 */
class StorageModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    companion object {
        const val TAG = "StorageModule"
        const val NAME = "StorageModule"
        // Buffer size for file copy — 4 MB for good throughput on large files
        const val BUFFER_SIZE = 4 * 1024 * 1024
    }

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun getName(): String = NAME

    /**
     * Copies a SAF content URI to the app's cache directory.
     * Returns the local absolute path.
     */
    @ReactMethod
    fun copyToCache(contentUri: String, promise: Promise) {
        scope.launch {
            try {
                val uri = Uri.parse(contentUri)
                val contentResolver = reactApplicationContext.contentResolver

                // Get original file name
                var displayName = "temp_${System.currentTimeMillis()}"
                contentResolver.query(uri, arrayOf("_display_name"), null, null, null)?.use { cursor ->
                    if (cursor.moveToFirst()) {
                        displayName = cursor.getString(0) ?: displayName
                    }
                }

                val cacheFile = File(reactApplicationContext.cacheDir, "input_${System.currentTimeMillis()}_$displayName")

                contentResolver.openInputStream(uri)?.use { input ->
                    FileOutputStream(cacheFile).use { output ->
                        val buffer = ByteArray(BUFFER_SIZE)
                        var bytesRead: Int
                        while (input.read(buffer).also { bytesRead = it } != -1) {
                            output.write(buffer, 0, bytesRead)
                        }
                    }
                } ?: throw IOException("Cannot open input stream for URI: $contentUri")

                promise.resolve(cacheFile.absolutePath)
            } catch (e: Exception) {
                Log.e(TAG, "copyToCache failed: ${e.message}", e)
                promise.reject("COPY_ERROR", e.message ?: "Failed to copy file", e)
            }
        }
    }

    /**
     * Saves a processed file to MediaStore (shows in gallery/file manager).
     * Returns the content URI of the saved file.
     */
    @ReactMethod
    fun saveToMediaStore(localPath: String, mimeType: String, displayName: String, promise: Promise) {
        scope.launch {
            try {
                val resolver = reactApplicationContext.contentResolver
                val sourceFile = File(localPath)

                if (!sourceFile.exists()) {
                    promise.reject("FILE_NOT_FOUND", "Source file not found: $localPath")
                    return@launch
                }

                val contentValues = ContentValues().apply {
                    put(MediaStore.MediaColumns.DISPLAY_NAME, displayName)
                    put(MediaStore.MediaColumns.MIME_TYPE, mimeType)
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        val relativePath = when {
                            mimeType.startsWith("video/") -> Environment.DIRECTORY_MOVIES + "/FrameDroid"
                            mimeType.startsWith("audio/") -> Environment.DIRECTORY_MUSIC + "/FrameDroid"
                            mimeType.startsWith("image/") -> Environment.DIRECTORY_PICTURES + "/FrameDroid"
                            else -> Environment.DIRECTORY_DOWNLOADS + "/FrameDroid"
                        }
                        put(MediaStore.MediaColumns.RELATIVE_PATH, relativePath)
                    }
                }

                val collection = when {
                    mimeType.startsWith("video/") -> MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
                    mimeType.startsWith("audio/") -> MediaStore.Audio.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
                    mimeType.startsWith("image/") -> MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
                    else -> MediaStore.Files.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
                }

                val itemUri = resolver.insert(collection, contentValues)
                    ?: throw IOException("MediaStore insert failed")

                resolver.openOutputStream(itemUri)?.use { output ->
                    FileInputStream(sourceFile).use { input ->
                        val buffer = ByteArray(BUFFER_SIZE)
                        var bytesRead: Int
                        while (input.read(buffer).also { bytesRead = it } != -1) {
                            output.write(buffer, 0, bytesRead)
                        }
                    }
                } ?: throw IOException("Cannot open MediaStore output stream")

                // Mark as completed (remove IS_PENDING flag on Android Q+)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    val updateValues = ContentValues().apply {
                        put(MediaStore.MediaColumns.IS_PENDING, 0)
                    }
                    resolver.update(itemUri, updateValues, null, null)
                }

                promise.resolve(itemUri.toString())
            } catch (e: Exception) {
                Log.e(TAG, "saveToMediaStore failed: ${e.message}", e)
                promise.reject("SAVE_ERROR", e.message ?: "Failed to save file", e)
            }
        }
    }

    @ReactMethod
    fun getFreeDiskSpace(promise: Promise) {
        scope.launch {
            try {
                val stat = android.os.StatFs(reactApplicationContext.cacheDir.absolutePath)
                val freeBytes = stat.availableBlocksLong * stat.blockSizeLong
                promise.resolve(freeBytes.toDouble())
            } catch (e: Exception) {
                promise.reject("DISK_ERROR", e.message ?: "Unknown", e)
            }
        }
    }

    @ReactMethod
    fun clearCache(promise: Promise) {
        scope.launch {
            try {
                val cacheDir = reactApplicationContext.cacheDir
                var deletedCount = 0
                cacheDir.listFiles()?.forEach { file ->
                    if (file.name.startsWith("input_") || file.name.startsWith("output_")) {
                        if (file.delete()) deletedCount++
                    }
                }
                promise.resolve(deletedCount)
            } catch (e: Exception) {
                promise.reject("CACHE_ERROR", e.message ?: "Unknown", e)
            }
        }
    }

    @ReactMethod
    fun addListener(eventName: String) {}

    @ReactMethod
    fun removeListeners(count: Int) {}

    override fun onCatalystInstanceDestroy() {
        super.onCatalystInstanceDestroy()
        scope.cancel()
    }
}
