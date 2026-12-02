package com.example.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.Group
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.example.data.local.UserEntity
import java.io.File
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import kotlin.math.abs

private val avatarPalettes = listOf(
  Color(0xFF1E5EFF) to Color(0xFFFFFFFF),
  Color(0xFF0E7C7B) to Color(0xFFFFFFFF),
  Color(0xFF3B4D6B) to Color(0xFFFFFFFF),
  Color(0xFF6B4C9A) to Color(0xFFFFFFFF),
  Color(0xFFB45309) to Color(0xFFFFFFFF),
  Color(0xFF1D6F42) to Color(0xFFFFFFFF),
)

@Composable
fun UserAvatar(
  user: UserEntity?,
  size: Dp = 44.dp,
  modifier: Modifier = Modifier,
) {
  val avatarFile = user?.avatarPath?.let { File(it) }?.takeIf { it.exists() }
  if (avatarFile != null) {
    AsyncImage(
      model = avatarFile,
      contentDescription = "${user.preferredName()} avatar",
      contentScale = ContentScale.Crop,
      modifier = modifier.size(size).clip(CircleShape),
    )
  } else {
    val label = user?.preferredName()?.trim().orEmpty()
    val initials = buildInitials(label.ifEmpty { "?" })
    val paletteIndex = abs((user?.usernameNormalized ?: label).hashCode()) % avatarPalettes.size
    val (bg, fg) = avatarPalettes[paletteIndex]
    Box(
      contentAlignment = Alignment.Center,
      modifier = modifier.size(size).clip(CircleShape).background(bg),
    ) {
      Text(
        text = initials,
        color = fg,
        fontWeight = FontWeight.SemiBold,
        fontSize = (size.value * 0.36f).sp,
      )
    }
  }
}

@Composable
fun SavedMessagesAvatar(size: Dp = 44.dp, modifier: Modifier = Modifier) {
  Box(
    contentAlignment = Alignment.Center,
    modifier =
      modifier
        .size(size)
        .clip(CircleShape)
        .background(MaterialTheme.colorScheme.secondaryContainer),
  ) {
    Icon(
      imageVector = Icons.Rounded.Bookmark,
      contentDescription = "Saved Messages",
      tint = MaterialTheme.colorScheme.onSecondaryContainer,
      modifier = Modifier.size(size * 0.48f),
    )
  }
}

@Composable
fun GroupAvatar(size: Dp = 44.dp, modifier: Modifier = Modifier) {
  Box(
    contentAlignment = Alignment.Center,
    modifier =
      modifier
        .size(size)
        .clip(CircleShape)
        .background(MaterialTheme.colorScheme.primaryContainer),
  ) {
    Icon(
      imageVector = Icons.Rounded.Group,
      contentDescription = "Group chat",
      tint = MaterialTheme.colorScheme.onPrimaryContainer,
      modifier = Modifier.size(size * 0.5f),
    )
  }
}

private fun buildInitials(name: String): String {
  val parts = name.split(" ", "_", ".").filter { it.isNotBlank() }
  return when {
    parts.size >= 2 -> "${parts[0].first().uppercaseChar()}${parts[1].first().uppercaseChar()}"
    name.length >= 2 -> name.take(2).uppercase(Locale.ROOT)
    else -> name.uppercase(Locale.ROOT)
  }
}

fun formatMessageTime(epochMs: Long): String {
  val fmt = SimpleDateFormat("h:mm a", Locale.getDefault())
  return fmt.format(Date(epochMs))
}

fun formatConversationTime(epochMs: Long): String {
  val now = Calendar.getInstance()
  val target = Calendar.getInstance().apply { timeInMillis = epochMs }
  return if (
    now.get(Calendar.YEAR) == target.get(Calendar.YEAR) &&
    now.get(Calendar.DAY_OF_YEAR) == target.get(Calendar.DAY_OF_YEAR)
  ) {
    SimpleDateFormat("h:mm a", Locale.getDefault()).format(Date(epochMs))
  } else if (now.get(Calendar.YEAR) == target.get(Calendar.YEAR)) {
    SimpleDateFormat("MMM d", Locale.getDefault()).format(Date(epochMs))
  } else {
    SimpleDateFormat("MM/dd/yy", Locale.getDefault()).format(Date(epochMs))
  }
}

fun formatDuration(durationMs: Long?): String {
  if (durationMs == null || durationMs <= 0L) return "0:00"
  val totalSeconds = (durationMs / 1000L).toInt()
  val hours = totalSeconds / 3600
  val minutes = (totalSeconds % 3600) / 60
  val seconds = totalSeconds % 60
  return if (hours > 0) {
    String.format(Locale.US, "%d:%02d:%02d", hours, minutes, seconds)
  } else {
    String.format(Locale.US, "%d:%02d", minutes, seconds)
  }
}
