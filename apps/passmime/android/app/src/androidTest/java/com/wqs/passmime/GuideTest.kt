package com.wqs.passmime

import androidx.compose.ui.test.*
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import org.junit.Rule
import org.junit.Test

class GuideTest {
    @get:Rule val ui = createAndroidComposeRule<MainActivity>()
    @Test fun replayWithoutStartingGame() {
        if (ui.onAllNodesWithTag("skip").fetchSemanticsNodes().isNotEmpty()) ui.onNodeWithTag("skip").performClick()
        ui.onNodeWithTag("help").performClick()
        ui.onNodeWithTag("replay").performClick()
        ui.onNodeWithTag("pick").assertIsDisplayed().performClick()
        ui.onNodeWithTag("got").assertIsDisplayed().performClick()
        ui.onNodeWithTag("pass").performClick()
        ui.onNodeWithTag("done").performScrollTo().assertIsDisplayed().performClick()
        ui.onNodeWithTag("deck-animals").assertIsDisplayed()
        ui.onNodeWithTag("pause").assertDoesNotExist()
    }

    @Test fun instantLanguageSwitch() {
        if (ui.onAllNodesWithTag("skip").fetchSemanticsNodes().isNotEmpty()) ui.onNodeWithTag("skip").performClick()
        ui.onNodeWithTag("settings").assertIsDisplayed().performClick()
        val titles = listOf("Settings","设置","設定","設定","설정","Einstellungen","Réglages","Ajustes","Ajustes","Impostazioni","الإعدادات")
        for (index in (1..10).toList()+0) {
            ui.onNodeWithTag("language").assertIsDisplayed().performClick()
            ui.onNode(hasText(nativeNames[index]) and hasAnyAncestor(isPopup())).performScrollTo().performClick()
            ui.onNodeWithText(titles[index]).assertIsDisplayed()
        }
        ui.onNodeWithTag("close").performClick()
        ui.onNodeWithTag("quick").assertIsDisplayed()
    }

    @Test fun freeDeckChallenge() {
        if (ui.onAllNodesWithTag("skip").fetchSemanticsNodes().isNotEmpty()) ui.onNodeWithTag("skip").performClick()
        ui.onNodeWithTag("deck-awkward").performScrollTo().performClick()
        ui.onNodeWithTag("duration-0").performScrollTo().performClick()
        val challenge = ui.onNodeWithTag("taboo").performScrollTo()
        if (isOff().matches(challenge.fetchSemanticsNode())) challenge.performClick()
        challenge.assertIsOn()
        ui.onNodeWithTag("play").performScrollTo().performClick()
        ui.onNodeWithTag("end-round").assertIsDisplayed()
        ui.onNodeWithTag("forbidden").assertIsDisplayed()
        val live = ui.onNodeWithTag("live-streak",useUnmergedTree=true)
        repeat(2) { ui.onNodeWithTag("got").performClick() }
        live.assertDoesNotExist()
        ui.onNodeWithTag("got").performClick()
        live.assertIsDisplayed()
        ui.onNodeWithTag("pass").performClick()
        live.assertDoesNotExist()
        ui.onNodeWithTag("pause").performClick()
        ui.onNodeWithTag("resume").performClick()
        ui.onNodeWithTag("end-round").performClick()
        ui.onNodeWithTag("best-streak").assertIsDisplayed()
        ui.onNodeWithTag("again").assertIsDisplayed().performClick()
        ui.onNodeWithTag("end-round").assertIsDisplayed().performClick()
        ui.onNodeWithTag("best-streak").assertDoesNotExist()
        ui.onNodeWithTag("close").performClick()
        ui.onNodeWithTag("duration-0").assertIsSelected()
        ui.onNodeWithTag("duration-60").performClick()
    }
}
