package com.example.ui.screens

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.Info
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Videocam
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import com.example.data.local.ConversationEntity
import com.example.data.local.MessageType
import com.example.data.local.MessageWithSender
import com.example.data.local.UserEntity
import com.example.ui.components.GroupAvatar
import com.example.ui.components.ImageLightboxDialog
import com.example.ui.components.SavedMessagesAvatar
import com.example.ui.components.UserAvatar
import com.example.ui.components.VideoPlayerDialog
import com.example.ui.components.formatDuration
import com.example.ui.components.formatMessageTime
import java.io.File

private data class PendingMediaAttachment(
  val uri: Uri,
  val forcedVideo: Boolean?,
  val label: String,
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ChatRoomScreen(
  conversation: ConversationEntity?,
  members: List<UserEntity>,
  messages: List<MessageWithSender>,
  currentUser: UserEntity,
  isMediaSending: Boolean,
  onBack: () -> Unit,
  onSendText: (String) -> Unit,
  onSendMedia: (uri: Uri, forcedVideo: Boolean?, caption: String?) -> Unit,
  onDeleteMessage: (String) -> Unit,
) {
  val context = LocalContext.current
  val clipboardManager = LocalClipboardManager.current
  val listState = rememberLazyListState()

  var draftText by remember { mutableStateOf("") }
  var pendingMedia by remember { mutableStateOf<PendingMediaAttachment?>(null) }
  var showAttachmentSheet by remember { mutableStateOf(false) }
  var showInfoSheet by remember { mutableStateOf(false) }
  var selectedActionMessage by remember { mutableStateOf<MessageWithSender?>(null) }

  var lightboxItem by remember { mutableStateOf<MessageWithSender?>(null) }
  var videoPlayerItem by remember { mutableStateOf<MessageWithSender?>(null) }

  val imagePicker = rememberLauncherForActivityResult(
    contract = ActivityResultContracts.PickVisualMedia()
  ) { uri ->
    if (uri != null) {
      pendingMedia = PendingMediaAttachment(uri = uri, forcedVideo = false, label = "Photo ready to send")
    }
  }

  val videoPicker = rememberLauncherForActivityResult(
    contract = ActivityResultContracts.PickVisualMedia()
  ) { uri ->
    if (uri != null) {
      pendingMedia = PendingMediaAttachment(uri = uri, forcedVideo = true, label = "Video ready to send")
    }
  }

  val documentPicker = rememberLauncherForActivityResult(
    contract = ActivityResultContracts.OpenDocument()
  ) { uri ->
    if (uri != null) {
      val mime = context.contentResolver.getType(uri)?.lowercase().orEmpty()
      val isVideo = mime.startsWith("video/")
      pendingMedia = PendingMediaAttachment(
        uri = uri,
        forcedVideo = if (mime.isNotEmpty()) isVideo else null,
        label = if (isVideo) "Video ready to send" else "Photo ready to send",
      )
    }
  }

  LaunchedEffect(messages.size) {
    if (messages.isNotEmpty()) {
      listState.animateScrollToItem(messages.lastIndex)
    }
  }

  val partner =
    if (conversation != null && !conversation.isGroup && !conversation.isSelfNote) {
      members.firstOrNull { it.id != currentUser.id }
    } else {
      null
    }

  val headerTitle =
    when {
      conversation == null -> "Chat"
      conversation.isSelfNote -> "Saved Messages"
      conversation.isGroup -> conversation.title?.takeIf { it.isNotBlank() } ?: "Group Chat"
      else -> partner?.preferredName() ?: "Direct Chat"
    }

  val headerSubtitle =
    when {
      conversation == null -> null
      conversation.isSelfNote -> "Personal notes, photos & videos"
      conversation.isGroup -> "${members.size} members"
      partner != null -> {
        listOfNotNull("@${partner.displayUsername}", partner.statusText?.takeIf { it.isNotBlank() })
          .joinToString(" · ")
      }
      else -> null
    }

  val sendMessageAction = {
    val attachment = pendingMedia
    val text = draftText
    if (attachment != null) {
      onSendMedia(attachment.uri, attachment.forcedVideo, text.takeIf { it.isNotBlank() })
      pendingMedia = null
      draftText = ""
    } else if (text.isNotBlank()) {
      onSendText(text)
      draftText = ""
    }
  }

  Scaffold(
    containerColor = MaterialTheme.colorScheme.background,
    topBar = {
      TopAppBar(
        navigationIcon = {
          IconButton(onClick = onBack, modifier = Modifier.size(48.dp)) {
            Icon(
              imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
              contentDescription = "Back",
            )
          }
        },
        title = {
          Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            modifier = Modifier.clickable { showInfoSheet = true },
          ) {
            when {
              conversation?.isSelfNote == true -> SavedMessagesAvatar(size = 38.dp)
              conversation?.isGroup == true -> GroupAvatar(size = 38.dp)
              else -> UserAvatar(user = partner, size = 38.dp)
            }
            Column(modifier = Modifier.weight(1f, fill = false)) {
              Text(
                text = headerTitle,
                style = MaterialTheme.typography.titleMedium,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
              )
              if (!headerSubtitle.isNullOrBlank()) {
                Text(
                  text = headerSubtitle,
                  style = MaterialTheme.typography.labelMedium,
                  color = MaterialTheme.colorScheme.onSurfaceVariant,
                  maxLines = 1,
                  overflow = TextOverflow.Ellipsis,
                )
              }
            }
          }
        },
        actions = {
          IconButton(onClick = { showInfoSheet = true }, modifier = Modifier.size(48.dp)) {
            Icon(
              imageVector = Icons.Rounded.Info,
              contentDescription = "Conversation details",
            )
          }
        },
        colors =
          TopAppBarDefaults.topAppBarColors(
            containerColor = MaterialTheme.colorScheme.surface,
          ),
      )
    },
  ) { innerPadding ->
    Column(
      modifier =
        Modifier
          .fillMaxSize()
          .padding(innerPadding)
          .navigationBarsPadding()
          .imePadding(),
    ) {
      if (isMediaSending) {
        LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
      }

      Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
        if (messages.isEmpty()) {
          Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier.align(Alignment.Center).padding(32.dp),
          ) {
            Text(
              text = "Start the conversation",
              style = MaterialTheme.typography.titleMedium,
            )
            Text(
              text = "Send a text message, share a photo, or attach a video using the bar below.",
              style = MaterialTheme.typography.bodyMedium,
              color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
          }
        } else {
          LazyColumn(
            state = listState,
            contentPadding = PaddingValues(horizontal = 14.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
            modifier = Modifier.fillMaxSize(),
          ) {
            items(messages, key = { it.message.id }) { item ->
              MessageBubble(
                item = item,
                isOutgoing = item.message.senderId == currentUser.id,
                showSenderName = conversation?.isGroup == true && item.message.senderId != currentUser.id,
                onImageClick = { lightboxItem = item },
                onVideoClick = { videoPlayerItem = item },
                onLongClick = { selectedActionMessage = item },
              )
            }
          }
        }
      }

      HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.5f))

      Surface(
        color = MaterialTheme.colorScheme.surface,
        modifier = Modifier.fillMaxWidth(),
      ) {
        Column(modifier = Modifier.fillMaxWidth()) {
          pendingMedia?.let { attachment ->
            Row(
              verticalAlignment = Alignment.CenterVertically,
              horizontalArrangement = Arrangement.spacedBy(10.dp),
              modifier =
                Modifier
                  .fillMaxWidth()
                  .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f))
                  .padding(horizontal = 14.dp, vertical = 8.dp),
            ) {
              Box(
                contentAlignment = Alignment.Center,
                modifier =
                  Modifier
                    .size(44.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(MaterialTheme.colorScheme.primaryContainer),
              ) {
                if (attachment.forcedVideo == true) {
                  Icon(
                    imageVector = Icons.Rounded.Videocam,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.onPrimaryContainer,
                  )
                } else {
                  AsyncImage(
                    model = attachment.uri,
                    contentDescription = "Selected media preview",
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize(),
                  )
                }
              }
              Column(modifier = Modifier.weight(1f)) {
                Text(
                  text = attachment.label,
                  style = MaterialTheme.typography.labelLarge,
                  color = MaterialTheme.colorScheme.onSurface,
                )
                Text(
                  text = "Add an optional caption or tap Send",
                  style = MaterialTheme.typography.labelMedium,
                  color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
              }
              IconButton(
                onClick = { pendingMedia = null },
                modifier = Modifier.size(44.dp),
              ) {
                Icon(
                  imageVector = Icons.Rounded.Close,
                  contentDescription = "Remove attachment",
                )
              }
            }
          }

          Row(
            verticalAlignment = Alignment.Bottom,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            modifier = Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 8.dp),
          ) {
            IconButton(
              onClick = { showAttachmentSheet = true },
              modifier = Modifier.size(48.dp),
            ) {
              Icon(
                imageVector = Icons.Rounded.Add,
                contentDescription = "Attach photo or video",
                tint = MaterialTheme.colorScheme.primary,
              )
            }

            IconButton(
              onClick = {
                imagePicker.launch(
                  PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                )
              },
              modifier = Modifier.size(44.dp),
            ) {
              Icon(
                imageVector = Icons.Rounded.Image,
                contentDescription = "Pick photo",
                tint = MaterialTheme.colorScheme.onSurfaceVariant,
              )
            }

            IconButton(
              onClick = {
                videoPicker.launch(
                  PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.VideoOnly)
                )
              },
              modifier = Modifier.size(44.dp),
            ) {
              Icon(
                imageVector = Icons.Rounded.Videocam,
                contentDescription = "Pick video",
                tint = MaterialTheme.colorScheme.onSurfaceVariant,
              )
            }

            OutlinedTextField(
              value = draftText,
              onValueChange = { draftText = it },
              placeholder = {
                Text(if (pendingMedia != null) "Add caption (optional)" else "Message")
              },
              maxLines = 4,
              shape = RoundedCornerShape(22.dp),
              colors =
                OutlinedTextFieldDefaults.colors(
                  focusedContainerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.4f),
                  unfocusedContainerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.4f),
                  focusedBorderColor = MaterialTheme.colorScheme.primary.copy(alpha = 0.6f),
                  unfocusedBorderColor = Color.Transparent,
                ),
              keyboardOptions = KeyboardOptions(imeAction = ImeAction.Send),
              keyboardActions = KeyboardActions(onSend = { sendMessageAction() }),
              modifier = Modifier.weight(1f),
            )

            val canSend = (draftText.isNotBlank() || pendingMedia != null) && !isMediaSending
            IconButton(
              onClick = sendMessageAction,
              enabled = canSend,
              modifier =
                Modifier
                  .size(48.dp)
                  .clip(CircleShape)
                  .background(
                    if (canSend) {
                      MaterialTheme.colorScheme.primary
                    } else {
                      MaterialTheme.colorScheme.surfaceVariant
                    }
                  ),
            ) {
              Icon(
                imageVector = Icons.AutoMirrored.Rounded.Send,
                contentDescription = "Send",
                tint =
                  if (canSend) {
                    MaterialTheme.colorScheme.onPrimary
                  } else {
                    MaterialTheme.colorScheme.onSurfaceVariant
                  },
              )
            }
          }
        }
      }
    }
  }

  if (showAttachmentSheet) {
    ModalBottomSheet(onDismissRequest = { showAttachmentSheet = false }) {
      Column(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
      ) {
        Text(
          text = "Share media",
          style = MaterialTheme.typography.titleLarge,
          modifier = Modifier.padding(bottom = 4.dp),
        )
        AttachmentOptionRow(
          icon = Icons.Rounded.Image,
          title = "Photo from gallery",
          subtitle = "Share an image with an optional caption",
          onClick = {
            showAttachmentSheet = false
            imagePicker.launch(
              PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
            )
          },
        )
        AttachmentOptionRow(
          icon = Icons.Rounded.Videocam,
          title = "Video from gallery",
          subtitle = "Share a video clip (up to 100 MB)",
          onClick = {
            showAttachmentSheet = false
            videoPicker.launch(
              PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.VideoOnly)
            )
          },
        )
        AttachmentOptionRow(
          icon = Icons.Rounded.FolderOpen,
          title = "Browse device files",
          subtitle = "Pick an image or video from Downloads or Files",
          onClick = {
            showAttachmentSheet = false
            documentPicker.launch(arrayOf("image/*", "video/*"))
          },
        )
        Spacer(modifier = Modifier.height(16.dp))
      }
    }
  }

  if (showInfoSheet) {
    ModalBottomSheet(onDismissRequest = { showInfoSheet = false }) {
      Column(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
      ) {
        Text(
          text = headerTitle,
          style = MaterialTheme.typography.titleLarge,
        )
        if (conversation?.isSelfNote == true) {
          Text(
            text = "Only you can see messages, photos, and videos in Saved Messages.",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
          )
        } else {
          Text(
            text = "Participants",
            style = MaterialTheme.typography.labelMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
          )
          members.forEach { member ->
            Row(
              verticalAlignment = Alignment.CenterVertically,
              horizontalArrangement = Arrangement.spacedBy(12.dp),
              modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
            ) {
              UserAvatar(user = member, size = 44.dp)
              Column(modifier = Modifier.weight(1f)) {
                Text(
                  text =
                    if (member.id == currentUser.id) {
                      "${member.preferredName()} (You)"
                    } else {
                      member.preferredName()
                    },
                  style = MaterialTheme.typography.titleMedium,
                )
                val meta = listOfNotNull(
                  "@${member.displayUsername}",
                  member.statusText?.takeIf { it.isNotBlank() },
                  member.location?.takeIf { it.isNotBlank() },
                )
                Text(
                  text = meta.joinToString(" · "),
                  style = MaterialTheme.typography.bodyMedium,
                  color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                if (!member.bio.isNullOrBlank()) {
                  Text(
                    text = member.bio,
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                  )
                }
              }
            }
          }
        }
        Spacer(modifier = Modifier.height(16.dp))
      }
    }
  }

  selectedActionMessage?.let { target ->
    ModalBottomSheet(onDismissRequest = { selectedActionMessage = null }) {
      Column(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
      ) {
        if (!target.message.textContent.isNullOrBlank()) {
          Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(14.dp),
            modifier =
              Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .clickable {
                  clipboardManager.setText(AnnotatedString(target.message.textContent))
                  selectedActionMessage = null
                }
                .padding(horizontal = 12.dp, vertical = 14.dp),
          ) {
            Icon(imageVector = Icons.Rounded.ContentCopy, contentDescription = null)
            Text(text = "Copy text", style = MaterialTheme.typography.titleMedium)
          }
        }

        if (target.message.senderId == currentUser.id) {
          Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(14.dp),
            modifier =
              Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .clickable {
                  onDeleteMessage(target.message.id)
                  selectedActionMessage = null
                }
                .padding(horizontal = 12.dp, vertical = 14.dp),
          ) {
            Icon(
              imageVector = Icons.Rounded.DeleteOutline,
              contentDescription = null,
              tint = MaterialTheme.colorScheme.error,
            )
            Text(
              text = "Delete message",
              style = MaterialTheme.typography.titleMedium,
              color = MaterialTheme.colorScheme.error,
            )
          }
        }
        Spacer(modifier = Modifier.height(16.dp))
      }
    }
  }

  lightboxItem?.let { item ->
    val path = item.message.mediaPath
    if (path != null) {
      ImageLightboxDialog(
        imagePath = path,
        caption = item.message.textContent,
        senderName = item.sender.preferredName(),
        onDismiss = { lightboxItem = null },
      )
    }
  }

  videoPlayerItem?.let { item ->
    val path = item.message.mediaPath
    if (path != null) {
      VideoPlayerDialog(
        videoPath = path,
        caption = item.message.textContent,
        senderName = item.sender.preferredName(),
        onDismiss = { videoPlayerItem = null },
      )
    }
  }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun MessageBubble(
  item: MessageWithSender,
  isOutgoing: Boolean,
  showSenderName: Boolean,
  onImageClick: () -> Unit,
  onVideoClick: () -> Unit,
  onLongClick: () -> Unit,
) {
  val msg = item.message
  val bubbleColor =
    if (isOutgoing) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surfaceVariant
  val textColor =
    if (isOutgoing) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurface
  val metaColor =
    if (isOutgoing) {
      MaterialTheme.colorScheme.onPrimary.copy(alpha = 0.78f)
    } else {
      MaterialTheme.colorScheme.onSurfaceVariant
    }

  val bubbleShape =
    RoundedCornerShape(
      topStart = 18.dp,
      topEnd = 18.dp,
      bottomStart = if (isOutgoing) 18.dp else 4.dp,
      bottomEnd = if (isOutgoing) 4.dp else 18.dp,
    )

  Row(
    horizontalArrangement = if (isOutgoing) Arrangement.End else Arrangement.Start,
    modifier = Modifier.fillMaxWidth(),
  ) {
    Surface(
      color = bubbleColor,
      shape = bubbleShape,
      modifier =
        Modifier
          .widthIn(max = 290.dp)
          .clip(bubbleShape)
          .combinedClickable(
            onClick = {
              when (msg.type) {
                MessageType.IMAGE -> onImageClick()
                MessageType.VIDEO -> onVideoClick()
                MessageType.TEXT -> {}
              }
            },
            onLongClick = onLongClick,
          ),
    ) {
      Column(
        modifier = Modifier.padding(
          horizontal = if (msg.type == MessageType.TEXT) 14.dp else 6.dp,
          vertical = if (msg.type == MessageType.TEXT) 9.dp else 6.dp,
        ),
        verticalArrangement = Arrangement.spacedBy(6.dp),
      ) {
        if (showSenderName) {
          Text(
            text = item.sender.preferredName(),
            style = MaterialTheme.typography.labelMedium,
            fontWeight = FontWeight.SemiBold,
            color = MaterialTheme.colorScheme.primary,
            modifier =
              Modifier.padding(
                horizontal = if (msg.type == MessageType.TEXT) 0.dp else 8.dp,
              ),
          )
        }

        if (msg.type == MessageType.IMAGE && msg.mediaPath != null) {
          AsyncImage(
            model = File(msg.mediaPath),
            contentDescription = msg.textContent ?: "Shared image",
            contentScale = ContentScale.Crop,
            modifier =
              Modifier
                .fillMaxWidth()
                .heightIn(min = 140.dp, max = 260.dp)
                .clip(RoundedCornerShape(14.dp))
                .clickable(onClick = onImageClick),
          )
        }

        if (msg.type == MessageType.VIDEO && msg.mediaPath != null) {
          Box(
            contentAlignment = Alignment.Center,
            modifier =
              Modifier
                .fillMaxWidth()
                .height(190.dp)
                .clip(RoundedCornerShape(14.dp))
                .background(Color(0xFF101622))
                .clickable(onClick = onVideoClick),
          ) {
            val thumbFile = msg.thumbnailPath?.let { File(it) }?.takeIf { it.exists() }
            if (thumbFile != null) {
              AsyncImage(
                model = thumbFile,
                contentDescription = "Video thumbnail",
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize(),
              )
            }
            Box(
              modifier = Modifier.fillMaxSize().background(Color.Black.copy(alpha = 0.28f)),
            )
            Box(
              contentAlignment = Alignment.Center,
              modifier =
                Modifier
                  .size(52.dp)
                  .clip(CircleShape)
                  .background(Color.Black.copy(alpha = 0.65f)),
            ) {
              Icon(
                imageVector = Icons.Rounded.PlayArrow,
                contentDescription = "Play video",
                tint = Color.White,
                modifier = Modifier.size(30.dp),
              )
            }
            Surface(
              color = Color.Black.copy(alpha = 0.7f),
              shape = RoundedCornerShape(8.dp),
              modifier = Modifier.align(Alignment.BottomEnd).padding(8.dp),
            ) {
              Text(
                text = formatDuration(msg.mediaDurationMs),
                style = MaterialTheme.typography.labelSmall,
                color = Color.White,
                modifier = Modifier.padding(horizontal = 7.dp, vertical = 3.dp),
              )
            }
          }
        }

        if (!msg.textContent.isNullOrBlank()) {
          Text(
            text = msg.textContent,
            style = MaterialTheme.typography.bodyLarge,
            color = textColor,
            modifier =
              Modifier.padding(
                horizontal = if (msg.type == MessageType.TEXT) 0.dp else 8.dp,
              ),
          )
        }

        Text(
          text = formatMessageTime(msg.createdAt),
          style = MaterialTheme.typography.labelSmall,
          color = metaColor,
          modifier =
            Modifier
              .align(Alignment.End)
              .padding(
                horizontal = if (msg.type == MessageType.TEXT) 0.dp else 8.dp,
                vertical = if (msg.type == MessageType.TEXT) 0.dp else 2.dp,
              ),
        )
      }
    }
  }
}

@Composable
private fun AttachmentOptionRow(
  icon: androidx.compose.ui.graphics.vector.ImageVector,
  title: String,
  subtitle: String,
  onClick: () -> Unit,
) {
  Row(
    verticalAlignment = Alignment.CenterVertically,
    horizontalArrangement = Arrangement.spacedBy(14.dp),
    modifier =
      Modifier
        .fillMaxWidth()
        .clip(RoundedCornerShape(14.dp))
        .clickable(onClick = onClick)
        .padding(horizontal = 12.dp, vertical = 12.dp),
  ) {
    Box(
      contentAlignment = Alignment.Center,
      modifier =
        Modifier
          .size(44.dp)
          .clip(CircleShape)
          .background(MaterialTheme.colorScheme.primaryContainer),
    ) {
      Icon(
        imageVector = icon,
        contentDescription = null,
        tint = MaterialTheme.colorScheme.onPrimaryContainer,
      )
    }
    Column(modifier = Modifier.weight(1f)) {
      Text(text = title, style = MaterialTheme.typography.titleMedium)
      Text(
        text = subtitle,
        style = MaterialTheme.typography.bodyMedium,
        color = MaterialTheme.colorScheme.onSurfaceVariant,
      )
    }
  }
}
