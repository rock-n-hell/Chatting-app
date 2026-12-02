package com.example.ui.screens

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ChatBubbleOutline
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.PersonAddAlt1
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.data.local.UserEntity
import com.example.ui.components.UserAvatar

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PeopleScreen(
  otherUsers: List<UserEntity>,
  onMessageUser: (String) -> Unit,
  onSwitchOrAddAccount: () -> Unit,
  modifier: Modifier = Modifier,
) {
  var query by remember { mutableStateOf("") }

  val filtered = remember(otherUsers, query) {
    val q = query.trim().lowercase()
    if (q.isEmpty()) {
      otherUsers
    } else {
      otherUsers.filter { user ->
        user.displayUsername.lowercase().contains(q) ||
          user.displayName?.lowercase()?.contains(q) == true ||
          user.bio?.lowercase()?.contains(q) == true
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
            text = "People",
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
    Column(modifier = Modifier.fillMaxSize().padding(innerPadding)) {
      OutlinedTextField(
        value = query,
        onValueChange = { query = it },
        placeholder = { Text("Find by username or name") },
        leadingIcon = { Icon(imageVector = Icons.Rounded.Search, contentDescription = null) },
        trailingIcon = {
          if (query.isNotEmpty()) {
            IconButton(onClick = { query = "" }) {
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
            verticalArrangement = Arrangement.spacedBy(12.dp),
          ) {
            Icon(
              imageVector = Icons.Rounded.PersonAddAlt1,
              contentDescription = null,
              tint = MaterialTheme.colorScheme.onSurfaceVariant,
              modifier = Modifier.size(44.dp),
            )
            Text(
              text = if (otherUsers.isEmpty()) "No other accounts yet" else "No matching people",
              style = MaterialTheme.typography.titleMedium,
            )
            Text(
              text =
                if (otherUsers.isEmpty()) {
                  "Create a second account with just a username and password to start messaging between accounts."
                } else {
                  "No accounts match \"$query\"."
                },
              style = MaterialTheme.typography.bodyMedium,
              color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            if (otherUsers.isEmpty()) {
              OutlinedButton(
                onClick = onSwitchOrAddAccount,
                shape = RoundedCornerShape(12.dp),
              ) {
                Text("Sign out & add account")
              }
            }
          }
        }
      } else {
        LazyColumn(
          contentPadding = PaddingValues(bottom = 24.dp, top = 6.dp),
          modifier = Modifier.fillMaxSize(),
        ) {
          items(filtered, key = { it.id }) { person ->
            Row(
              verticalAlignment = Alignment.CenterVertically,
              horizontalArrangement = Arrangement.spacedBy(14.dp),
              modifier =
                Modifier
                  .fillMaxWidth()
                  .clickable { onMessageUser(person.id) }
                  .padding(horizontal = 16.dp, vertical = 12.dp),
            ) {
              UserAvatar(user = person, size = 48.dp)
              Column(
                verticalArrangement = Arrangement.spacedBy(2.dp),
                modifier = Modifier.weight(1f),
              ) {
                Text(
                  text = person.preferredName(),
                  style = MaterialTheme.typography.titleMedium,
                  maxLines = 1,
                  overflow = TextOverflow.Ellipsis,
                )
                val subtitleParts = buildList {
                  add("@${person.displayUsername}")
                  person.statusText?.takeIf { it.isNotBlank() }?.let { add(it) }
                  person.location?.takeIf { it.isNotBlank() }?.let { add(it) }
                }
                Text(
                  text = subtitleParts.joinToString(" · "),
                  style = MaterialTheme.typography.bodyMedium,
                  color = MaterialTheme.colorScheme.onSurfaceVariant,
                  maxLines = 1,
                  overflow = TextOverflow.Ellipsis,
                )
                if (!person.bio.isNullOrBlank()) {
                  Text(
                    text = person.bio,
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                  )
                }
              }
              IconButton(
                onClick = { onMessageUser(person.id) },
                modifier = Modifier.size(48.dp),
              ) {
                Icon(
                  imageVector = Icons.Rounded.ChatBubbleOutline,
                  contentDescription = "Message ${person.displayUsername}",
                  tint = MaterialTheme.colorScheme.primary,
                )
              }
            }
            HorizontalDivider(
              color = MaterialTheme.colorScheme.outline.copy(alpha = 0.45f),
              modifier = Modifier.padding(start = 78.dp, end = 16.dp),
            )
          }
        }
      }
    }
  }
}
