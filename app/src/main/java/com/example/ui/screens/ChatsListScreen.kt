package com.example.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.ChatBubbleOutline
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.GroupAdd
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Videocam
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.data.local.ConversationPreview
import com.example.data.local.MessageType
import com.example.data.local.UserEntity
import com.example.ui.components.GroupAvatar
import com.example.ui.components.SavedMessagesAvatar
import com.example.ui.components.UserAvatar
import com.example.ui.components.formatConversationTime

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ChatsListScreen(
  currentUser: UserEntity,
  conversations: List<ConversationPreview>,
  otherUsers: List<UserEntity>,
  onOpenConversation: (String) -> Unit,
  onStartDirectChat: (String) -> Unit,
  onOpenSavedMessages: () -> Unit,
  onCreateGroupChat: (title: String, memberIds: List<String>) -> Unit,
  modifier: Modifier = Modifier,
) {
  var searchQuery by remember { mutableStateOf("") }
  var showNewChatSheet by remember { mutableStateOf(false) }

  val filtered = remember(conversations, searchQuery, currentUser.id) {
    val q = searchQuery.trim().lowercase()
    if (q.isEmpty()) {
      conversations
    } else {
      conversations.filter { preview ->
        val title = resolveConversationTitle(preview, currentUser.id).lowercase()
        val lastText = preview.lastMessage?.textContent?.lowercase().orEmpty()
        val usernames = preview.members.joinToString(" ") { it.displayUsername.lowercase() }
        title.contains(q) || lastText.contains(q) || usernames.contains(q)
      }
    }
  }

  Scaffold(
    modifier = modifier.fillMaxSize(),
    containerColor = MaterialTheme.colorScheme.background,
    topBar = {
      TopAppBar(
        title = {
          Text(
            text = "Chats",
            style = MaterialTheme.typography.headlineMedium,
          )
        },
        colors =
          TopAppBarDefaults.topAppBarColors(
            containerColor = MaterialTheme.colorScheme.background,
          ),
      )
    },
    floatingActionButton = {
      FloatingActionButton(
        onClick = { showNewChatSheet = true },
        containerColor = MaterialTheme.colorScheme.primary,
        contentColor = MaterialTheme.colorScheme.onPrimary,
      ) {
        Icon(
          imageVector = Icons.Rounded.Add,
          contentDescription = "New chat",
        )
      }
    },
  ) { innerPadding ->
    Column(
      modifier = Modifier.fillMaxSize().padding(innerPadding),
    ) {
      OutlinedTextField(
        value = searchQuery,
        onValueChange = { searchQuery = it },
        placeholder = { Text("Search messages or people") },
        leadingIcon = {
          Icon(
            imageVector = Icons.Rounded.Search,
            contentDescription = null,
          )
        },
        trailingIcon = {
          if (searchQuery.isNotEmpty()) {
            IconButton(onClick = { searchQuery = "" }) {
              Icon(imageVector = Icons.Rounded.Close, contentDescription = "Clear search")
            }
          }
        },
        singleLine = true,
        shape = RoundedCornerShape(14.dp),
        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 6.dp),
      )

      if (filtered.isEmpty()) {
        Box(
          contentAlignment = Alignment.Center,
          modifier = Modifier.fillMaxSize().padding(32.dp),
        ) {
          Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(10.dp),
          ) {
            Icon(
              imageVector = Icons.Rounded.ChatBubbleOutline,
              contentDescription = null,
              tint = MaterialTheme.colorScheme.onSurfaceVariant,
              modifier = Modifier.size(44.dp),
            )
            Text(
              text = if (searchQuery.isBlank()) "No conversations yet" else "No matching chats",
              style = MaterialTheme.typography.titleMedium,
            )
            Text(
              text =
                if (searchQuery.isBlank()) {
                  "Tap + to message someone, start a group, or save photos and videos for yourself."
                } else {
                  "Try searching a different username or phrase."
                },
              style = MaterialTheme.typography.bodyMedium,
              color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
          }
        }
      } else {
        LazyColumn(
          contentPadding = PaddingValues(bottom = 96.dp, top = 6.dp),
          modifier = Modifier.fillMaxSize(),
        ) {
          items(filtered, key = { it.conversation.id }) { preview ->
            ConversationRow(
              preview = preview,
              currentUserId = currentUser.id,
              onClick = { onOpenConversation(preview.conversation.id) },
            )
            HorizontalDivider(
              color = MaterialTheme.colorScheme.outline.copy(alpha = 0.45f),
              modifier = Modifier.padding(start = 84.dp, end = 16.dp),
            )
          }
        }
      }
    }
  }

  if (showNewChatSheet) {
    NewChatSheet(
      otherUsers = otherUsers,
      onDismiss = { showNewChatSheet = false },
      onOpenSavedMessages = {
        showNewChatSheet = false
        onOpenSavedMessages()
      },
      onStartDirect = { userId ->
        showNewChatSheet = false
        onStartDirectChat(userId)
      },
      onCreateGroup = { title, memberIds ->
        showNewChatSheet = false
        onCreateGroupChat(title, memberIds)
      },
    )
  }
}

@Composable
private fun ConversationRow(
  preview: ConversationPreview,
  currentUserId: String,
  onClick: () -> Unit,
) {
  val title = resolveConversationTitle(preview, currentUserId)
  val partner =
    if (!preview.conversation.isGroup && !preview.conversation.isSelfNote) {
      preview.members.firstOrNull { it.id != currentUserId }
    } else {
      null
    }
  val lastMsg = preview.lastMessage
  val timestamp = lastMsg?.createdAt ?: preview.conversation.updatedAt

  Row(
    verticalAlignment = Alignment.CenterVertically,
    horizontalArrangement = Arrangement.spacedBy(14.dp),
    modifier =
      Modifier
        .fillMaxWidth()
        .clickable(onClick = onClick)
        .padding(horizontal = 16.dp, vertical = 12.dp),
  ) {
    when {
      preview.conversation.isSelfNote -> SavedMessagesAvatar(size = 52.dp)
      preview.conversation.isGroup -> GroupAvatar(size = 52.dp)
      else -> UserAvatar(user = partner, size = 52.dp)
    }

    Column(
      verticalArrangement = Arrangement.spacedBy(4.dp),
      modifier = Modifier.weight(1f),
    ) {
      Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
        modifier = Modifier.fillMaxWidth(),
      ) {
        Text(
          text = title,
          style = MaterialTheme.typography.titleMedium,
          color = MaterialTheme.colorScheme.onBackground,
          maxLines = 1,
          overflow = TextOverflow.Ellipsis,
          modifier = Modifier.weight(1f).padding(end = 8.dp),
        )
        Text(
          text = formatConversationTime(timestamp),
          style = MaterialTheme.typography.labelSmall,
          color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
      }

      Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(5.dp),
      ) {
        if (lastMsg == null) {
          Text(
            text =
              if (preview.conversation.isSelfNote) {
                "Send yourself messages, photos, or videos"
              } else {
                "Tap to send a message"
              },
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
          )
        } else {
          val prefix =
            if (lastMsg.senderId == currentUserId && !preview.conversation.isSelfNote) {
              "You: "
            } else if (preview.conversation.isGroup && preview.lastSender != null) {
              "${preview.lastSender.preferredName()}: "
            } else {
              ""
            }

          if (lastMsg.type == MessageType.IMAGE) {
            Icon(
              imageVector = Icons.Rounded.Image,
              contentDescription = null,
              tint = MaterialTheme.colorScheme.primary,
              modifier = Modifier.size(16.dp),
            )
          } else if (lastMsg.type == MessageType.VIDEO) {
            Icon(
              imageVector = Icons.Rounded.Videocam,
              contentDescription = null,
              tint = MaterialTheme.colorScheme.secondary,
              modifier = Modifier.size(16.dp),
            )
          }

          val summaryBody =
            when (lastMsg.type) {
              MessageType.TEXT -> lastMsg.textContent.orEmpty()
              MessageType.IMAGE ->
                lastMsg.textContent?.takeIf { it.isNotBlank() }?.let { "Photo · $it" } ?: "Photo"
              MessageType.VIDEO ->
                lastMsg.textContent?.takeIf { it.isNotBlank() }?.let { "Video · $it" } ?: "Video"
            }

          Text(
            text = "$prefix$summaryBody",
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
          )
        }
      }
    }
  }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun NewChatSheet(
  otherUsers: List<UserEntity>,
  onDismiss: () -> Unit,
  onOpenSavedMessages: () -> Unit,
  onStartDirect: (String) -> Unit,
  onCreateGroup: (title: String, memberIds: List<String>) -> Unit,
) {
  var creatingGroup by remember { mutableStateOf(false) }
  var groupTitle by remember { mutableStateOf("") }
  val selectedIds = remember { mutableStateListOf<String>() }

  ModalBottomSheet(onDismissRequest = onDismiss) {
    Column(
      modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 8.dp),
      verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
      Row(
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
        modifier = Modifier.fillMaxWidth(),
      ) {
        Text(
          text = if (creatingGroup) "New Group Chat" else "Start a Conversation",
          style = MaterialTheme.typography.titleLarge,
        )
        if (otherUsers.isNotEmpty()) {
          TextButton(
            onClick = {
              creatingGroup = !creatingGroup
              selectedIds.clear()
            }
          ) {
            Text(if (creatingGroup) "Direct Chat" else "New Group")
          }
        }
      }

      if (!creatingGroup) {
        Surface(
          shape = RoundedCornerShape(14.dp),
          color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.6f),
          modifier = Modifier.fillMaxWidth().clickable(onClick = onOpenSavedMessages),
        ) {
          Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            modifier = Modifier.padding(14.dp),
          ) {
            Icon(
              imageVector = Icons.Rounded.Bookmark,
              contentDescription = null,
              tint = MaterialTheme.colorScheme.secondary,
            )
            Column {
              Text(
                text = "Saved Messages",
                style = MaterialTheme.typography.titleMedium,
              )
              Text(
                text = "Your personal space for notes, photos, and videos",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
              )
            }
          }
        }
      } else {
        OutlinedTextField(
          value = groupTitle,
          onValueChange = { groupTitle = it },
          label = { Text("Group name") },
          placeholder = { Text("e.g. Weekend Trip") },
          singleLine = true,
          modifier = Modifier.fillMaxWidth(),
        )
      }

      if (otherUsers.isEmpty()) {
        Surface(
          shape = RoundedCornerShape(14.dp),
          color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f),
          modifier = Modifier.fillMaxWidth(),
        ) {
          Column(
            modifier = Modifier.padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp),
          ) {
            Text(
              text = "No other accounts yet",
              style = MaterialTheme.typography.titleMedium,
            )
            Text(
              text =
                "To chat with another person on this device, sign out in Profile and create a second username/password account.",
              style = MaterialTheme.typography.bodyMedium,
              color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
          }
        }
      } else {
        Text(
          text = if (creatingGroup) "Choose participants" else "People",
          style = MaterialTheme.typography.labelMedium,
          color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
        LazyColumn(
          modifier = Modifier.fillMaxWidth().height(260.dp),
        ) {
          items(otherUsers, key = { it.id }) { person ->
            val checked = selectedIds.contains(person.id)
            Row(
              verticalAlignment = Alignment.CenterVertically,
              horizontalArrangement = Arrangement.spacedBy(12.dp),
              modifier =
                Modifier
                  .fillMaxWidth()
                  .clickable {
                    if (creatingGroup) {
                      if (checked) selectedIds.remove(person.id) else selectedIds.add(person.id)
                    } else {
                      onStartDirect(person.id)
                    }
                  }
                  .padding(vertical = 10.dp),
            ) {
              UserAvatar(user = person, size = 42.dp)
              Column(modifier = Modifier.weight(1f)) {
                Text(
                  text = person.preferredName(),
                  style = MaterialTheme.typography.titleMedium,
                  fontWeight = FontWeight.Medium,
                )
                Text(
                  text = "@${person.displayUsername}",
                  style = MaterialTheme.typography.bodyMedium,
                  color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
              }
              if (creatingGroup) {
                Checkbox(
                  checked = checked,
                  onCheckedChange = { isChecked ->
                    if (isChecked) selectedIds.add(person.id) else selectedIds.remove(person.id)
                  },
                )
              }
            }
          }
        }

        if (creatingGroup) {
          Button(
            onClick = { onCreateGroup(groupTitle, selectedIds.toList()) },
            enabled = groupTitle.isNotBlank() && selectedIds.isNotEmpty(),
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth().height(48.dp),
          ) {
            Icon(imageVector = Icons.Rounded.GroupAdd, contentDescription = null)
            Spacer(modifier = Modifier.width(8.dp))
            Text("Create Group (${selectedIds.size})")
          }
        }
      }

      Spacer(modifier = Modifier.height(16.dp))
    }
  }
}

fun resolveConversationTitle(preview: ConversationPreview, currentUserId: String): String {
  if (preview.conversation.isSelfNote) return "Saved Messages"
  if (preview.conversation.isGroup) {
    return preview.conversation.title?.takeIf { it.isNotBlank() } ?: "Group Chat"
  }
  val partner = preview.members.firstOrNull { it.id != currentUserId }
  return partner?.preferredName() ?: "Direct Chat"
}
