package com.example

import com.example.data.security.PasswordHasher
import com.example.ui.components.formatDuration
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [36])
class RelayTests {
  @Test
  fun `password hashing uses unique salts and verifies accurately`() {
    val first = PasswordHasher.hashPassword("secret123")
    val second = PasswordHasher.hashPassword("secret123")

    assertNotEquals(first.saltBase64, second.saltBase64)
    assertNotEquals(first.hashBase64, second.hashBase64)
    assertTrue(PasswordHasher.verifyPassword("secret123", first.hashBase64, first.saltBase64))
    assertFalse(PasswordHasher.verifyPassword("wrong", first.hashBase64, first.saltBase64))
  }

  @Test
  fun `duration formatting renders tabular mm ss strings`() {
    assertEquals("0:00", formatDuration(null))
    assertEquals("0:14", formatDuration(14_200L))
    assertEquals("2:05", formatDuration(125_000L))
    assertEquals("1:01:05", formatDuration(3_665_000L))
  }
}
