package com.example.ui

import android.app.Application
import android.net.Uri
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.example.data.local.ConversationEntity
import com.example.data.local.ConversationPreview
import com.example.data.local.MessageWithSender
import com.example.data.local.RelayDatabase
import com.example.data.local.UserEntity
import com.example.data.media.MediaStorageManager
import com.example.data.repository.ChatRepository
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

sealed interface SessionState {
  data object Loading : SessionState
  data object SignedOut : SessionState
  data class SignedIn(val user: UserEntity) : SessionState
}

class RelayViewModel(application: Application) : AndroidViewModel(application) {
  private val database = RelayDatabase.getInstance(application)
  private val mediaStorage = MediaStorageManager(application)
  private val repository = ChatRepository(application, database.relayDao(), mediaStorage)

  val sessionState: StateFlow<SessionState> =
    repository.currentUserFlow
      .map { user -> if (user == null) SessionState.SignedOut else SessionState.SignedIn(user) }
      .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), SessionState.Loading)

  val allUsers: StateFlow<List<UserEntity>> =
    repository.allUsersFlow.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

  val otherUsers: StateFlow<List<UserEntity>> =
    repository.otherUsersFlow.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

  @OptIn(ExperimentalCoroutinesApi::class)
  val conversations: StateFlow<List<ConversationPreview>> =
    repository.activeUserIdFlow
      .flatMapLatest { userId ->
        if (userId == null) flowOf(emptyList()) else repository.observeConversationPreviews(userId)
      }
      .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

  private val _authBusy = MutableStateFlow(false)
  val authBusy: StateFlow<Boolean> = _authBusy.asStateFlow()

  private val _authError = MutableStateFlow<String?>(null)
  val authError: StateFlow<String?> = _authError.asStateFlow()

  private val _mediaSending = MutableStateFlow(false)
  val mediaSending: StateFlow<Boolean> = _mediaSending.asStateFlow()

  private val _uiNotice = MutableStateFlow<String?>(null)
  val uiNotice: StateFlow<String?> = _uiNotice.asStateFlow()

  fun clearAuthError() {
    _authError.value = null
  }

  fun clearNotice() {
    _uiNotice.value = null
  }

  fun register(
    username: String,
    password: String,
    displayName: String? = null,
    bio: String? = null,
    statusText: String? = null,
    location: String? = null,
    avatarUri: Uri? = null,
  ) {
    viewModelScope.launch {
      _authBusy.value = true
      _authError.value = null
      repository.register(
        username = username,
        password = password,
        displayName = displayName,
        bio = bio,
        statusText = statusText,
        location = location,
        avatarUri = avatarUri,
      ).onFailure { err ->
        _authError.value = err.message ?: "Could not create account."
      }
      _authBusy.value = false
    }
  }

  fun login(username: String, password: String) {
    viewModelScope.launch {
      _authBusy.value = true
      _authError.value = null
      repository.login(username, password).onFailure { err ->
        _authError.value = err.message ?: "Could not sign in."
      }
      _authBusy.value = false
    }
  }

  fun logout() {
    viewModelScope.launch {
      repository.logout()
      _authError.value = null
    }
  }

  fun updateOptionalProfile(
    userId: String,
    displayName: String?,
    bio: String?,
    statusText: String?,
    location: String?,
    newAvatarUri: Uri? = null,
    removeAvatar: Boolean = false,
    onDone: (() -> Unit)? = null,
  ) {
    viewModelScope.launch {
      repository.updateOptionalProfile(
        userId = userId,
        displayName = displayName,
        bio = bio,
        statusText = statusText,
        location = location,
        newAvatarUri = newAvatarUri,
        removeAvatar = removeAvatar,
      ).onSuccess {
        _uiNotice.value = "Profile details saved."
        onDone?.invoke()
      }.onFailure { err ->
        _uiNotice.value = err.message ?: "Could not update profile."
      }
    }
  }

  fun changePassword(
    userId: String,
    currentPassword: String,
    newPassword: String,
    onSuccess: () -> Unit,
  ) {
    viewModelScope.launch {
      repository.changePassword(userId, currentPassword, newPassword)
        .onSuccess {
          _uiNotice.value = "Password updated."
          onSuccess()
        }
        .onFailure { err ->
          _uiNotice.value = err.message ?: "Could not update password."
        }
    }
  }

  fun openDirectChat(currentUserId: String, otherUserId: String, onReady: (String) -> Unit) {
    viewModelScope.launch {
      val id = repository.getOrCreateDirectConversation(currentUserId, otherUserId)
      onReady(id)
    }
  }

  fun openSavedMessages(userId: String, onReady: (String) -> Unit) {
    viewModelScope.launch {
      val id = repository.getOrCreateSavedMessages(userId)
      onReady(id)
    }
  }

  fun createGroupChat(
    creatorId: String,
    title: String,
    memberIds: List<String>,
    onReady: (String) -> Unit,
  ) {
    viewModelScope.launch {
      repository.createGroupConversation(creatorId, title, memberIds)
        .onSuccess(onReady)
        .onFailure { err ->
          _uiNotice.value = err.message ?: "Could not create group."
        }
    }
  }

  fun observeConversation(conversationId: String): Flow<ConversationEntity?> =
    repository.observeConversation(conversationId)

  fun observeConversationMembers(conversationId: String): Flow<List<UserEntity>> =
    repository.observeConversationMembers(conversationId)

  fun observeMessages(conversationId: String): Flow<List<MessageWithSender>> =
    repository.observeMessagesWithSender(conversationId)

  fun sendText(conversationId: String, senderId: String, text: String) {
    viewModelScope.launch {
      repository.sendTextMessage(conversationId, senderId, text)
        .onFailure { err ->
          _uiNotice.value = err.message ?: "Could not send message."
        }
    }
  }

  fun sendMedia(
    conversationId: String,
    senderId: String,
    uri: Uri,
    forcedVideo: Boolean? = null,
    caption: String? = null,
  ) {
    viewModelScope.launch {
      _mediaSending.value = true
      repository.sendMediaMessage(conversationId, senderId, uri, forcedVideo, caption)
        .onFailure { err ->
          _uiNotice.value = err.message ?: "Could not attach media."
        }
      _mediaSending.value = false
    }
  }

  fun deleteMessage(messageId: String, requesterId: String) {
    viewModelScope.launch {
      repository.deleteMessage(messageId, requesterId)
        .onFailure { err ->
          _uiNotice.value = err.message ?: "Could not delete message."
        }
    }
  }
}
