// What the «?» window says about each page. A topic:
//   { group, title, text, target?, tour?, covers? }
// `target`: the piece of the page it is about (a selector, or some of them: the first one on the screen counts); `tour`: it is a stop of
// the guided tour; `covers`: the controls it explains, by their id (or tool:, setting:, key: …). test/test-help.js checks that
// every control of the pages is covered: a new button without its words here fails the tests.
import { commonTopics } from "./common.js";
import { gameTopics } from "./game.js";
import {
  achievementsTopics,
  campaignTopics,
  casesTopics,
  communityTopics,
  dailyTopics,
  glossaryTopics,
  homeTopics,
  privacyTopics,
  tutorialTopics,
} from "./pages.js";
import { campaignEditorTopics, editorTopics, moderationTopics, stepsTopics } from "./making.js";

export const VIEWS = {
  index: homeTopics,
  cases: casesTopics,
  game: gameTopics,
  campaign: campaignTopics,
  daily: dailyTopics,
  community: communityTopics,
  achievements: achievementsTopics,
  glossary: glossaryTopics,
  tutorial: tutorialTopics,
  privacy: privacyTopics,
  editor: editorTopics,
  steps: stepsTopics,
  "campaign-editor": campaignEditorTopics,
  moderation: moderationTopics,
};

// `context`: { page, lessons } (the special rules of the case on the board: lessons/index.js)
export const topicsOf = (view, context = {}) => [...(VIEWS[view] ?? VIEWS.index)(context), ...commonTopics()];
