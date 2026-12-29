package dev.merrymen.app

import java.util.Base64
import org.json.JSONObject
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class BridgeTest {
  private fun parts(text: String) = JSONObject(text).let { all -> all.keys().asSequence().associateWith { all.get(it) } }

  @Test fun `a question is answered with its own number`() {
    val ask = readAsk("""{"id": 7, "ask": "face", "why": "Send 5 dollars", "url": 3, "title": " "}""")!!
    assertEquals("face", ask.ask)
    assertEquals("Send 5 dollars", ask.word("why"))
    assertNull(ask.word("url"))
    assertNull(ask.word("title"))
    assertNull(ask.word("text"))
    for ((why, answer) in listOf(null to """{"id": 7, "ok": true}""", "no" to """{"id": 7, "ok": false, "why": "no"}""")) assertEquals(parts(answer), parts(ask.answer(why)))
  }

  @Test fun `what is no question gets no answer`() {
    for (text in listOf(null, "", "ready", "[]", """{"ask": "ready"}""", """{"id": 1}""", """{"id": 1, "ask": 2}""")) assertNull(text, readAsk(text))
  }

  @Test fun `only a real picture of a fair size is shared`() {
    val png = byteArrayOf(0x89.toByte(), 80, 78, 71, 13, 10, 26, 10)
    val data = { bytes: ByteArray -> "data:image/png;base64," + Base64.getEncoder().encodeToString(bytes) }
    assertArrayEquals(png, pictureOf(data(png)))
    assertEquals(3 * 1024 * 1024, pictureOf(data(png.copyOf(3 * 1024 * 1024)))!!.size)
    for (bad in listOf(data(png.copyOf(3 * 1024 * 1024 + 1)), data("<svg/>".toByteArray()), data(png).replace("png", "gif"), "data:image/png;base64,***", "https://a.example/a.png")) {
      assertNull(pictureOf(bad))
    }
  }

  @Test fun `a file keeps its kind, and its name leads to no folder`() {
    val (kind, bytes) = bytesOf("data:text/csv;charset=utf-8;base64,YSxi")!!
    assertEquals("text/csv" to "a,b", kind to String(bytes))
    assertEquals("application/octet-stream", bytesOf("data:;base64,YQ==")!!.first)
    for (bad in listOf("", "data:text/plain,hello", "data:text/plain;base64,*", "blob:x")) assertNull(bytesOf(bad))
    assertEquals("CASH-7-pnl.png", fileName("CASH-7-pnl.png"))
    assertEquals("_.._etc_passwd", fileName("../../etc/passwd"))
    assertEquals("merrymen", fileName(".."))
  }
}
