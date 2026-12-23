# Releasing on iOS

The app project is ready to build. What is left needs an Apple account, so it
has to be done by the account owner.

## Before the first upload

1. Join the [Apple Developer Program](https://developer.apple.com/programs/) (paid, yearly).
2. Run `npm install` and `npm run ios`. In Xcode, open App > Signing &
   Capabilities and choose your team.
3. Check the bundle identifier, `com.indisofyar.lockedinatclosing`. It cannot
   be changed after the first upload. To change it, edit it in Xcode and in
   `capacitor.config.json`.
4. In [App Store Connect](https://appstoreconnect.apple.com), create a new iOS
   app with that bundle identifier. This is also where you find out whether the
   name is free.

## Each upload

1. Raise the build number (Xcode > App > General > Build). Every upload needs a new one.
2. Run `npm run ios:sync`.
3. In Xcode, choose "Any iOS Device" and then Product > Archive.
4. In the Organizer window, choose Distribute App > App Store Connect.

From April 2027 Apple only accepts builds made with the iOS 27 SDK (Xcode 27).

## TestFlight or the App Store

The game is about five minutes long and ends on a cliffhanger. Apple's review
guideline 2.2 sends demos and betas to TestFlight and turns them away from the
App Store, so this version is a good fit for TestFlight. Wait for a complete
case, or a self-contained first episode, before submitting to the App Store.

## Store listing (draft)

| Field | Limit | Text |
| --- | --- | --- |
| Name | 30 | Locked in at Closing |
| Subtitle | 30 | A cosy cat detective mystery |
| Category | | Games: Adventure, Puzzle |
| Keywords | 100 | mystery,clue,noir,whodunit,story,puzzle,mall,80s,notebook,investigate,point and click,hand drawn |
| Support URL | | https://github.com/indisofyar/Detective-Game/issues |
| Privacy policy URL | | https://detective-game-hazel-eta.vercel.app/privacy.html |

**Promotional text (170)**

> The restaurant is dark, your friends are gone and the mall is locked until nine. Grab your camera, open your notebook and find out who left you behind.

**Description**

> Tabby Moretti went out for dinner with her friends. Now it is the middle of the night, she is under a table in a dark Italian restaurant, and Starlight Mall is locked until morning.
>
> Walk Tabby around hand-drawn rooms, take flash photos of anything odd, and collect words in your notebook. Then use those words to fill in the case page and work out what really happened.
>
> - Explore a 1980s shopping mall after hours
> - Question Gerald, the sleepiest night guard in the business
> - Catch people out by showing them the right clue
> - Solve cases by filling in the blanks
> - No ads, no accounts, plays offline

## Answers for App Store Connect

- **App privacy:** Data Not Collected.
- **Encryption:** already answered in `Info.plist` (none beyond Apple's own).
- **Age rating:** fill in the questionnaire yourself. The current story has no
  violence, gambling or bad language. The dinner toast is meant to be
  lemonade, but nothing on screen says so, so decide how to answer on alcohol.
- **Sign-in for review:** not needed.
- **Review note:** "Tap the floor to walk, tap an object to use it. Chapters on
  the title screen jumps to any part of the game."

## Screenshots

`tools/store-screenshots.mjs` takes them at 2868 x 1320 (iPhone 6.9") and
2752 x 2064 (iPad 13"). Run it again whenever the art changes.
