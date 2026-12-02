package com.example.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable

private val DarkColorScheme =
  darkColorScheme(
    primary = RelayPrimaryDark,
    onPrimary = RelayOnPrimaryDark,
    primaryContainer = RelayPrimaryContainerDark,
    onPrimaryContainer = RelayOnPrimaryContainerDark,
    secondary = RelaySecondaryDark,
    onSecondary = RelayOnSecondaryDark,
    secondaryContainer = RelaySecondaryContainerDark,
    onSecondaryContainer = RelayOnSecondaryContainerDark,
    background = RelayBackgroundDark,
    onBackground = RelayOnSurfaceDark,
    surface = RelaySurfaceDark,
    onSurface = RelayOnSurfaceDark,
    surfaceVariant = RelaySurfaceVariantDark,
    onSurfaceVariant = RelayOnSurfaceVariantDark,
    outline = RelayOutlineDark,
    outlineVariant = RelayOutlineDark,
    error = RelayErrorDark,
  )

private val LightColorScheme =
  lightColorScheme(
    primary = RelayPrimaryLight,
    onPrimary = RelayOnPrimaryLight,
    primaryContainer = RelayPrimaryContainerLight,
    onPrimaryContainer = RelayOnPrimaryContainerLight,
    secondary = RelaySecondaryLight,
    onSecondary = RelayOnSecondaryLight,
    secondaryContainer = RelaySecondaryContainerLight,
    onSecondaryContainer = RelayOnSecondaryContainerLight,
    background = RelayBackgroundLight,
    onBackground = RelayOnSurfaceLight,
    surface = RelaySurfaceLight,
    onSurface = RelayOnSurfaceLight,
    surfaceVariant = RelaySurfaceVariantLight,
    onSurfaceVariant = RelayOnSurfaceVariantLight,
    outline = RelayOutlineLight,
    outlineVariant = RelayOutlineLight,
    error = RelayErrorLight,
  )

@Composable
fun MyApplicationTheme(
  darkTheme: Boolean = isSystemInDarkTheme(),
  content: @Composable () -> Unit,
) {
  val colorScheme = if (darkTheme) DarkColorScheme else LightColorScheme
  MaterialTheme(colorScheme = colorScheme, typography = Typography, content = content)
}
