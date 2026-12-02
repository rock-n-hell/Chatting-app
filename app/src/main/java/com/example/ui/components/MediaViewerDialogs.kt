package com.example.ui.components

import android.net.Uri
import android.widget.MediaController
import android.widget.VideoView
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import coil.compose.AsyncImage
import java.io.File

@Composable
fun ImageLightboxDialog(
  imagePath: String,
  caption: String?,
  senderName: String,
  onDismiss: () -> Unit,
) {
  var scale by remember { mutableFloatStateOf(1f) }
  var offset by remember { mutableStateOf(Offset.Zero) }

  Dialog(
    onDismissRequest = onDismiss,
    properties = DialogProperties(usePlatformDefaultWidth = false),
  ) {
    Box(
      modifier =
        Modifier
          .fillMaxSize()
          .background(Color.Black)
          .pointerInput(Unit) {
            detectTransformGestures { _, pan, zoom, _ ->
              val nextScale = (scale * zoom).coerceIn(1f, 4f)
              scale = nextScale
              offset = if (nextScale > 1f) offset + pan else Offset.Zero
            }
          },
    ) {
      AsyncImage(
        model = File(imagePath),
        contentDescription = caption ?: "Shared photo from $senderName",
        contentScale = ContentScale.Fit,
        modifier =
          Modifier
            .fillMaxSize()
            .graphicsLayer(
              scaleX = scale,
              scaleY = scale,
              translationX = offset.x,
              translationY = offset.y,
            ),
      )

      Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
        modifier =
          Modifier
            .fillMaxWidth()
            .align(Alignment.TopCenter)
            .background(
              Brush.verticalGradient(listOf(Color.Black.copy(alpha = 0.7f), Color.Transparent))
            )
            .statusBarsPadding()
            .padding(horizontal = 12.dp, vertical = 10.dp),
      ) {
        Text(
          text = senderName,
          style = MaterialTheme.typography.titleMedium,
          color = Color.White,
          modifier = Modifier.padding(start = 4.dp),
        )
        IconButton(
          onClick = onDismiss,
          modifier =
            Modifier
              .size(48.dp)
              .background(Color.White.copy(alpha = 0.14f), CircleShape),
        ) {
          Icon(
            imageVector = Icons.Rounded.Close,
            contentDescription = "Close image viewer",
            tint = Color.White,
          )
        }
      }

      if (!caption.isNullOrBlank()) {
        Box(
          modifier =
            Modifier
              .fillMaxWidth()
              .align(Alignment.BottomCenter)
              .background(
                Brush.verticalGradient(listOf(Color.Transparent, Color.Black.copy(alpha = 0.8f)))
              )
              .navigationBarsPadding()
              .padding(horizontal = 20.dp, vertical = 18.dp),
        ) {
          Text(
            text = caption,
            style = MaterialTheme.typography.bodyLarge,
            color = Color.White,
          )
        }
      }
    }
  }
}

@Composable
fun VideoPlayerDialog(
  videoPath: String,
  caption: String?,
  senderName: String,
  onDismiss: () -> Unit,
) {
  var isLoading by remember { mutableStateOf(true) }
  var hasError by remember { mutableStateOf(false) }
  var videoViewRef by remember { mutableStateOf<VideoView?>(null) }

  DisposableEffect(Unit) {
    onDispose {
      runCatching { videoViewRef?.stopPlayback() }
    }
  }

  Dialog(
    onDismissRequest = onDismiss,
    properties = DialogProperties(usePlatformDefaultWidth = false),
  ) {
    Box(modifier = Modifier.fillMaxSize().background(Color.Black)) {
      if (!hasError) {
        AndroidView(
          factory = { context ->
            VideoView(context).apply {
              val controller = MediaController(context)
              controller.setAnchorView(this)
              setMediaController(controller)
              setVideoURI(Uri.fromFile(File(videoPath)))
              setOnPreparedListener { mp ->
                isLoading = false
                mp.isLooping = false
                start()
              }
              setOnErrorListener { _, _, _ ->
                isLoading = false
                hasError = true
                true
              }
              videoViewRef = this
            }
          },
          modifier = Modifier.fillMaxSize().align(Alignment.Center),
        )
      }

      if (isLoading && !hasError) {
        CircularProgressIndicator(
          color = Color.White,
          modifier = Modifier.align(Alignment.Center),
        )
      }

      if (hasError) {
        Column(
          horizontalAlignment = Alignment.CenterHorizontally,
          verticalArrangement = Arrangement.spacedBy(8.dp),
          modifier = Modifier.align(Alignment.Center).padding(24.dp),
        ) {
          Icon(
            imageVector = Icons.Rounded.ErrorOutline,
            contentDescription = null,
            tint = Color.White,
            modifier = Modifier.size(40.dp),
          )
          Text(
            text = "Unable to play this video format on this device.",
            style = MaterialTheme.typography.bodyMedium,
            color = Color.White,
          )
        }
      }

      Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
        modifier =
          Modifier
            .fillMaxWidth()
            .align(Alignment.TopCenter)
            .background(
              Brush.verticalGradient(listOf(Color.Black.copy(alpha = 0.72f), Color.Transparent))
            )
            .statusBarsPadding()
            .padding(horizontal = 12.dp, vertical = 10.dp),
      ) {
        Text(
          text = senderName,
          style = MaterialTheme.typography.titleMedium,
          color = Color.White,
          modifier = Modifier.padding(start = 4.dp),
        )
        IconButton(
          onClick = onDismiss,
          modifier =
            Modifier
              .size(48.dp)
              .background(Color.White.copy(alpha = 0.14f), CircleShape),
        ) {
          Icon(
            imageVector = Icons.Rounded.Close,
            contentDescription = "Close video player",
            tint = Color.White,
          )
        }
      }

      if (!caption.isNullOrBlank()) {
        Box(
          modifier =
            Modifier
              .fillMaxWidth()
              .align(Alignment.BottomCenter)
              .background(
                Brush.verticalGradient(listOf(Color.Transparent, Color.Black.copy(alpha = 0.8f)))
              )
              .navigationBarsPadding()
              .padding(horizontal = 20.dp, vertical = 18.dp),
        ) {
          Text(
            text = caption,
            style = MaterialTheme.typography.bodyLarge,
            color = Color.White,
          )
        }
      }
    }
  }
}
