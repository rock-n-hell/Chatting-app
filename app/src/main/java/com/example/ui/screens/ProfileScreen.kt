package com.example.ui.screens

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.AddAPhoto
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.LockReset
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.example.data.local.UserEntity
import com.example.ui.components.UserAvatar
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ProfileScreen(
  user: UserEntity,
  onSaveOptionalDetails: (
    displayName: String?,
    bio: String?,
    statusText: String?,
    location: String?,
    newAvatarUri: Uri?,
    removeAvatar: Boolean,
  ) -> Unit,
  onChangePassword: (currentPassword: String, newPassword: String, onSuccess: () -> Unit) -> Unit,
  onLogout: () -> Unit,
  modifier: Modifier = Modifier,
) {
  var displayName by remember(user.id, user.displayName) { mutableStateOf(user.displayName.orEmpty()) }
  var bio by remember(user.id, user.bio) { mutableStateOf(user.bio.orEmpty()) }
  var statusText by remember(user.id, user.statusText) { mutableStateOf(user.statusText.orEmpty()) }
  var location by remember(user.id, user.location) { mutableStateOf(user.location.orEmpty()) }
  var pendingAvatarUri by remember(user.id) { mutableStateOf<Uri?>(null) }
  var removeAvatar by remember(user.id, user.avatarPath) { mutableStateOf(false) }

  var showPasswordDialog by remember { mutableStateOf(false) }

  val avatarPicker = rememberLauncherForActivityResult(
    contract = ActivityResultContracts.PickVisualMedia()
  ) { uri ->
    if (uri != null) {
      pendingAvatarUri = uri
      removeAvatar = false
    }
  }

  val joinedDate = remember(user.createdAt) {
    SimpleDateFormat("MMM d, yyyy", Locale.getDefault()).format(Date(user.createdAt))
  }

  val hasChanges =
    displayName.trim() != user.displayName.orEmpty() ||
      bio.trim() != user.bio.orEmpty() ||
      statusText.trim() != user.statusText.orEmpty() ||
      location.trim() != user.location.orEmpty() ||
      pendingAvatarUri != null ||
      removeAvatar

  Scaffold(
    modifier = modifier.fillMaxSize(),
    containerColor = MaterialTheme.colorScheme.background,
    topBar = {
      TopAppBar(
        title = {
          Text(
            text = "Profile",
            style = MaterialTheme.typography.headlineMedium,
          )
        },
        colors =
          TopAppBarDefaults.topAppBarColors(
            containerColor = MaterialTheme.colorScheme.background,
          ),
      )
    },
  ) { innerPadding ->
    Column(
      modifier =
        Modifier
          .fillMaxSize()
          .padding(innerPadding)
          .verticalScroll(rememberScrollState())
          .padding(horizontal = 20.dp, vertical = 12.dp),
      verticalArrangement = Arrangement.spacedBy(18.dp),
    ) {
      Surface(
        shape = RoundedCornerShape(20.dp),
        color = MaterialTheme.colorScheme.surface,
        tonalElevation = 1.dp,
        modifier = Modifier.fillMaxWidth(),
      ) {
        Row(
          verticalAlignment = Alignment.CenterVertically,
          horizontalArrangement = Arrangement.spacedBy(16.dp),
          modifier = Modifier.padding(18.dp),
        ) {
          Box(
            contentAlignment = Alignment.Center,
            modifier =
              Modifier
                .size(72.dp)
                .clip(CircleShape)
                .clickable {
                  avatarPicker.launch(
                    PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                  )
                },
          ) {
            when {
              pendingAvatarUri != null -> {
                AsyncImage(
                  model = pendingAvatarUri,
                  contentDescription = "New profile photo",
                  contentScale = ContentScale.Crop,
                  modifier = Modifier.fillMaxSize(),
                )
              }
              removeAvatar -> {
                UserAvatar(user = user.copy(avatarPath = null), size = 72.dp)
              }
              else -> {
                UserAvatar(user = user, size = 72.dp)
              }
            }
            Box(
              contentAlignment = Alignment.Center,
              modifier =
                Modifier
                  .align(Alignment.BottomEnd)
                  .size(26.dp)
                  .clip(CircleShape)
                  .background(MaterialTheme.colorScheme.primary),
            ) {
              Icon(
                imageVector = Icons.Rounded.AddAPhoto,
                contentDescription = "Change photo",
                tint = MaterialTheme.colorScheme.onPrimary,
                modifier = Modifier.size(14.dp),
              )
            }
          }

          Column(
            verticalArrangement = Arrangement.spacedBy(3.dp),
            modifier = Modifier.weight(1f),
          ) {
            Text(
              text = user.preferredName(),
              style = MaterialTheme.typography.titleLarge,
            )
            Text(
              text = "@${user.displayUsername} · Joined $joinedDate",
              style = MaterialTheme.typography.bodyMedium,
              color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            if ((user.avatarPath != null && !removeAvatar) || pendingAvatarUri != null) {
              TextButton(
                onClick = {
                  pendingAvatarUri = null
                  removeAvatar = true
                },
              ) {
                Icon(
                  imageVector = Icons.Rounded.DeleteOutline,
                  contentDescription = null,
                  modifier = Modifier.size(16.dp),
                )
                Spacer(modifier = Modifier.width(4.dp))
                Text("Remove photo")
              }
            }
          }
        }
      }

      Surface(
        shape = RoundedCornerShape(20.dp),
        color = MaterialTheme.colorScheme.surface,
        tonalElevation = 1.dp,
        modifier = Modifier.fillMaxWidth(),
      ) {
        Column(
          modifier = Modifier.padding(18.dp),
          verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
          Text(
            text = "Optional details",
            style = MaterialTheme.typography.titleMedium,
          )
          Text(
            text = "Only your username and password are required. Everything below is completely optional.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
          )

          OutlinedTextField(
            value = displayName,
            onValueChange = { displayName = it },
            label = { Text("Display name (optional)") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
          )

          OutlinedTextField(
            value = statusText,
            onValueChange = { statusText = it },
            label = { Text("Status (optional)") },
            placeholder = { Text("e.g. Available") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
          )

          OutlinedTextField(
            value = bio,
            onValueChange = { bio = it },
            label = { Text("Bio (optional)") },
            maxLines = 3,
            modifier = Modifier.fillMaxWidth(),
          )

          OutlinedTextField(
            value = location,
            onValueChange = { location = it },
            label = { Text("Location (optional)") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
          )

          Button(
            onClick = {
              onSaveOptionalDetails(
                displayName,
                bio,
                statusText,
                location,
                pendingAvatarUri,
                removeAvatar,
              )
              pendingAvatarUri = null
              removeAvatar = false
            },
            enabled = hasChanges,
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth().height(48.dp),
          ) {
            Text("Save Details")
          }
        }
      }

      Surface(
        shape = RoundedCornerShape(20.dp),
        color = MaterialTheme.colorScheme.surface,
        tonalElevation = 1.dp,
        modifier = Modifier.fillMaxWidth(),
      ) {
        Column(
          modifier = Modifier.padding(18.dp),
          verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
          Text(
            text = "Account",
            style = MaterialTheme.typography.titleMedium,
          )
          OutlinedButton(
            onClick = { showPasswordDialog = true },
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth().height(48.dp),
          ) {
            Icon(imageVector = Icons.Rounded.LockReset, contentDescription = null)
            Spacer(modifier = Modifier.width(8.dp))
            Text("Change Password")
          }
          OutlinedButton(
            onClick = onLogout,
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth().height(48.dp),
          ) {
            Icon(imageVector = Icons.AutoMirrored.Rounded.Logout, contentDescription = null)
            Spacer(modifier = Modifier.width(8.dp))
            Text("Sign Out / Switch Account")
          }
        }
      }

      Spacer(modifier = Modifier.height(16.dp))
    }
  }

  if (showPasswordDialog) {
    ChangePasswordDialog(
      onDismiss = { showPasswordDialog = false },
      onSubmit = { currentPw, newPw ->
        onChangePassword(currentPw, newPw) {
          showPasswordDialog = false
        }
      },
    )
  }
}

@Composable
private fun ChangePasswordDialog(
  onDismiss: () -> Unit,
  onSubmit: (currentPassword: String, newPassword: String) -> Unit,
) {
  var currentPassword by remember { mutableStateOf("") }
  var newPassword by remember { mutableStateOf("") }

  AlertDialog(
    onDismissRequest = onDismiss,
    title = { Text("Change Password") },
    text = {
      Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        OutlinedTextField(
          value = currentPassword,
          onValueChange = { currentPassword = it },
          label = { Text("Current password") },
          singleLine = true,
          visualTransformation = PasswordVisualTransformation(),
          modifier = Modifier.fillMaxWidth(),
        )
        OutlinedTextField(
          value = newPassword,
          onValueChange = { newPassword = it },
          label = { Text("New password (min 4 chars)") },
          singleLine = true,
          visualTransformation = PasswordVisualTransformation(),
          modifier = Modifier.fillMaxWidth(),
        )
      }
    },
    confirmButton = {
      Button(
        onClick = { onSubmit(currentPassword, newPassword) },
        enabled = currentPassword.isNotBlank() && newPassword.length >= 4,
      ) {
        Text("Update")
      }
    },
    dismissButton = {
      TextButton(onClick = onDismiss) {
        Text("Cancel")
      }
    },
  )
}
