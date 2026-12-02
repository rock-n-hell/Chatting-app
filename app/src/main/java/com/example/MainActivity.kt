package com.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ChatBubble
import androidx.compose.material.icons.rounded.ChatBubbleOutline
import androidx.compose.material.icons.rounded.People
import androidx.compose.material.icons.rounded.PeopleOutline
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.PersonOutline
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.example.ui.RelayViewModel
import com.example.ui.SessionState
import com.example.ui.screens.AuthScreen
import com.example.ui.screens.ChatRoomScreen
import com.example.ui.screens.ChatsListScreen
import com.example.ui.screens.PeopleScreen
import com.example.ui.screens.ProfileScreen
import com.example.ui.theme.MyApplicationTheme

private object Routes {
  const val CHATS = "chats"
  const val PEOPLE = "people"
  const val PROFILE = "profile"
  const val CHAT_ROOM = "chat/{conversationId}"

  fun chatRoom(conversationId: String): String = "chat/$conversationId"
}

class MainActivity : ComponentActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    enableEdgeToEdge()
    setContent {
      MyApplicationTheme {
        RelayApp()
      }
    }
  }
}

@Composable
fun RelayApp(viewModel: RelayViewModel = viewModel()) {
  val sessionState by viewModel.sessionState.collectAsStateWithLifecycle()
  val allUsers by viewModel.allUsers.collectAsStateWithLifecycle()
  val otherUsers by viewModel.otherUsers.collectAsStateWithLifecycle()
  val conversations by viewModel.conversations.collectAsStateWithLifecycle()
  val authBusy by viewModel.authBusy.collectAsStateWithLifecycle()
  val authError by viewModel.authError.collectAsStateWithLifecycle()
  val mediaSending by viewModel.mediaSending.collectAsStateWithLifecycle()
  val uiNotice by viewModel.uiNotice.collectAsStateWithLifecycle()

  val snackbarHostState = remember { SnackbarHostState() }

  LaunchedEffect(uiNotice) {
    val msg = uiNotice
    if (msg != null) {
      snackbarHostState.showSnackbar(msg)
      viewModel.clearNotice()
    }
  }

  when (val state = sessionState) {
    SessionState.Loading -> {
      Box(contentAlignment = Alignment.Center, modifier = Modifier.fillMaxSize()) {
        CircularProgressIndicator()
      }
    }

    SessionState.SignedOut -> {
      AuthScreen(
        existingUsers = allUsers,
        isBusy = authBusy,
        errorMessage = authError,
        onClearError = viewModel::clearAuthError,
        onRegister = viewModel::register,
        onLogin = viewModel::login,
      )
    }

    is SessionState.SignedIn -> {
      val currentUser = state.user
      val navController = rememberNavController()
      val backStackEntry by navController.currentBackStackEntryAsState()
      val currentRoute = backStackEntry?.destination?.route
      val showBottomBar =
        currentRoute == Routes.CHATS ||
          currentRoute == Routes.PEOPLE ||
          currentRoute == Routes.PROFILE

      Scaffold(
        snackbarHost = { SnackbarHost(hostState = snackbarHostState) },
        bottomBar = {
          if (showBottomBar) {
            NavigationBar(containerColor = MaterialTheme.colorScheme.surface) {
              NavigationBarItem(
                selected = currentRoute == Routes.CHATS,
                onClick = {
                  navController.navigate(Routes.CHATS) {
                    popUpTo(navController.graph.findStartDestination().id) { saveState = true }
                    launchSingleTop = true
                    restoreState = true
                  }
                },
                icon = {
                  Icon(
                    imageVector =
                      if (currentRoute == Routes.CHATS) {
                        Icons.Rounded.ChatBubble
                      } else {
                        Icons.Rounded.ChatBubbleOutline
                      },
                    contentDescription = "Chats",
                  )
                },
                label = { Text("Chats") },
              )
              NavigationBarItem(
                selected = currentRoute == Routes.PEOPLE,
                onClick = {
                  navController.navigate(Routes.PEOPLE) {
                    popUpTo(navController.graph.findStartDestination().id) { saveState = true }
                    launchSingleTop = true
                    restoreState = true
                  }
                },
                icon = {
                  Icon(
                    imageVector =
                      if (currentRoute == Routes.PEOPLE) {
                        Icons.Rounded.People
                      } else {
                        Icons.Rounded.PeopleOutline
                      },
                    contentDescription = "People",
                  )
                },
                label = { Text("People") },
              )
              NavigationBarItem(
                selected = currentRoute == Routes.PROFILE,
                onClick = {
                  navController.navigate(Routes.PROFILE) {
                    popUpTo(navController.graph.findStartDestination().id) { saveState = true }
                    launchSingleTop = true
                    restoreState = true
                  }
                },
                icon = {
                  Icon(
                    imageVector =
                      if (currentRoute == Routes.PROFILE) {
                        Icons.Rounded.Person
                      } else {
                        Icons.Rounded.PersonOutline
                      },
                    contentDescription = "Profile",
                  )
                },
                label = { Text("Profile") },
              )
            }
          }
        },
      ) { innerPadding ->
        NavHost(
          navController = navController,
          startDestination = Routes.CHATS,
          modifier =
            if (showBottomBar) {
              Modifier.fillMaxSize().padding(bottom = innerPadding.calculateBottomPadding())
            } else {
              Modifier.fillMaxSize()
            },
        ) {
          composable(Routes.CHATS) {
            ChatsListScreen(
              currentUser = currentUser,
              conversations = conversations,
              otherUsers = otherUsers,
              onOpenConversation = { conversationId ->
                navController.navigate(Routes.chatRoom(conversationId))
              },
              onStartDirectChat = { otherUserId ->
                viewModel.openDirectChat(currentUser.id, otherUserId) { conversationId ->
                  navController.navigate(Routes.chatRoom(conversationId))
                }
              },
              onOpenSavedMessages = {
                viewModel.openSavedMessages(currentUser.id) { conversationId ->
                  navController.navigate(Routes.chatRoom(conversationId))
                }
              },
              onCreateGroupChat = { title, memberIds ->
                viewModel.createGroupChat(currentUser.id, title, memberIds) { conversationId ->
                  navController.navigate(Routes.chatRoom(conversationId))
                }
              },
            )
          }

          composable(Routes.PEOPLE) {
            PeopleScreen(
              otherUsers = otherUsers,
              onMessageUser = { otherUserId ->
                viewModel.openDirectChat(currentUser.id, otherUserId) { conversationId ->
                  navController.navigate(Routes.chatRoom(conversationId))
                }
              },
              onSwitchOrAddAccount = viewModel::logout,
            )
          }

          composable(Routes.PROFILE) {
            ProfileScreen(
              user = currentUser,
              onSaveOptionalDetails = { displayName, bio, statusText, location, newAvatarUri, removeAvatar ->
                viewModel.updateOptionalProfile(
                  userId = currentUser.id,
                  displayName = displayName,
                  bio = bio,
                  statusText = statusText,
                  location = location,
                  newAvatarUri = newAvatarUri,
                  removeAvatar = removeAvatar,
                )
              },
              onChangePassword = { currentPw, newPw, onSuccess ->
                viewModel.changePassword(currentUser.id, currentPw, newPw, onSuccess)
              },
              onLogout = viewModel::logout,
            )
          }

          composable(
            route = Routes.CHAT_ROOM,
            arguments = listOf(navArgument("conversationId") { type = NavType.StringType }),
          ) { entry ->
            val conversationId = entry.arguments?.getString("conversationId") ?: return@composable
            val conversation by viewModel.observeConversation(conversationId)
              .collectAsStateWithLifecycle(initialValue = null)
            val members by viewModel.observeConversationMembers(conversationId)
              .collectAsStateWithLifecycle(initialValue = emptyList())
            val messages by viewModel.observeMessages(conversationId)
              .collectAsStateWithLifecycle(initialValue = emptyList())

            ChatRoomScreen(
              conversation = conversation,
              members = members,
              messages = messages,
              currentUser = currentUser,
              isMediaSending = mediaSending,
              onBack = { navController.popBackStack() },
              onSendText = { text ->
                viewModel.sendText(conversationId, currentUser.id, text)
              },
              onSendMedia = { uri, forcedVideo, caption ->
                viewModel.sendMedia(conversationId, currentUser.id, uri, forcedVideo, caption)
              },
              onDeleteMessage = { messageId ->
                viewModel.deleteMessage(messageId, currentUser.id)
              },
            )
          }
        }
      }
    }
  }
}
