/*
 * wopr.js
 *
 * A full-viewport page intro in the spirit of early-1980s computer
 * graphics: a modem dials in on a glowing dot-matrix terminal, a
 * mainframe answers in a synthetic voice, and the picture cuts to a
 * wall of vector situation boards: an attack that turns out not to be
 * real, a hunt for the launch code over games of tic-tac-toe, and then
 * one war game after another until nobody wins.
 * A tribute to the 1983 movie WarGames. All of the pictures and sound
 * effects are drawn and synthesized at run time. The voices are short
 * low-fidelity clips kept in wopr-voice.js, which this script loads
 * from its own folder.
 *
 * Usage: load it in <head> WITHOUT defer or async, so the page never
 * flashes before the black screen appears.
 *
 *   <script src="wopr.js"></script>
 *
 * Controls: any key or click pauses and offers Continue or Exit.
 * ESC exits at any time. Scrolling is blocked until the intro ends.
 *
 * Optional settings, as data attributes on the script tag (or as keys
 * of a window.WOPR_OPTIONS object defined before the script loads,
 * using the camelCase name, for example { voice: "off" }):
 *
 *   data-start="gate"         "gate" waits on a PRESS ANY KEY screen.
 *                             Browsers block sound until the visitor
 *                             interacts, so this is what lets the modem
 *                             and the voice be heard. "auto" starts at
 *                             once and stays silent until the visitor
 *                             pauses and continues.
 *   data-autoplay="true"      "false" does nothing on load; call
 *                             WOPR.play() yourself.
 *   data-voice="clips"        "clips" - the recorded clips in
 *                             wopr-voice.js (falls back to "browser" if
 *                             the file cannot be loaded).
 *                             "browser" - the browser's built-in speech,
 *                             pitched down and slowed.
 *                             "off" - no voice.
 *   data-voice-src=""         URL of wopr-voice.js if it is not in the
 *                             same folder as wopr.js
 *   data-voice-pitch="0.35"   0 to 2, browser voice only
 *   data-voice-rate="0.8"     0.5 to 2, browser voice only
 *   data-speak-captions="true"  also speak the human lines
 *   data-sound="true"         modem, key clicks, blips, rumble
 *   data-volume="0.6"         0 to 1
 *   data-speed="1"            time multiplier for the whole show
 *   data-scene=""             start at a scene: dial, logon, chat,
 *                             sides, board, finale
 *   data-color="#8fdcff"      terminal phosphor color
 *   data-once="session"       run only once per browser session
 *
 * Script API: WOPR.play(options), WOPR.stop().
 * A "wopr:done" event fires on document when the intro ends.
 *
 * The board scene strobes. Visitors who ask their system for reduced
 * motion get a slower version without the rapid flashing.
 *
 * Map outlines are generated from Natural Earth (public domain) by
 * tools/gen-map.py. The vector lettering is the HP 1345A display's
 * stroke font, read from its character ROMs by tools/gen-font.py (ROM
 * layout worked out by Poul-Henning Kamp). The voice clips are built
 * by tools/gen-voice.py.
 */
(function () {
	'use strict';
	if (window.WOPR) { return; }

	var scriptTag = document.currentScript;

	/* ---------- data ---------- */

	var MAP = {world:[[-678,-538,28,-9,-42,-8,-55,27,36,-13,18,16,15,-13],[1454,-408,29,-1,-4,-23,-19,-3,-13,23,7,4],[1730,-409,12,-4,-15,-21,4,-5,-16,-3,-9,-17,-13,-7,-26,4,3,11,35,21,16,20,9,1],[1746,-362,22,-17,17,2,-5,-15,-8,1,-20,-26,-5,4,2,14,-11,4,9,21,-21,29,17,-8,3,-9],[1671,-222,-16,5,-15,16,31,-21],[501,-136,3,-21,-7,0,-26,-92,-17,-7,-14,6,-7,29,11,20,-4,27,4,12,33,16,15,26,9,-16],[1436,-138,18,-12,10,-40,24,-14,9,-19,10,-1,24,-37,5,-20,-7,-35,-26,-41,-3,-17,-37,-16,-14,6,1,5,-14,-9,-30,8,-10,19,-15,5,1,12,-14,-9,10,24,-18,-20,-17,23,-30,11,-52,-7,-19,-8,-5,-9,-38,-1,-19,-11,-30,9,7,26,-24,55,5,-4,-4,9,8,-7,-8,19,7,26,1,-7,25,18,42,10,21,33,9,-7,-4,5,22,24,14,4,25,-12,10,25,20,4,-8,8,6,2,29,-11,12,3,5,-5,-15,-26,47,-27,11,13,12,57,11,-31],[1244,-101,-9,-1,16,15,22,3,-29,-17],[1086,-68,22,3,49,-19,-11,-4,-92,19,7,10,25,-9],[1520,-55,-18,-8,-19,6,18,7,7,-5,7,13,8,-1,-3,-12],[1341,-12,3,-16,11,-6,8,11,20,6,63,-22,14,-16,16,-6,-4,-13,35,-32,-28,5,-19,20,-13,5,-21,-17,-35,12,-15,-3,11,11,-8,19,-42,19,-7,-6,-10,13,17,6,-15,0,-17,13,19,5,17,-8],[1252,14,-15,-12,-35,0,7,-16,24,8,-18,-13,17,-34,-10,0,5,8,-12,-1,-5,20,-7,-3,1,-26,-10,1,1,19,-7,7,12,34,9,7,20,-4,23,5],[1058,-59,-11,0,-21,17,-73,97,22,-3,31,-31,11,0,21,-20,-4,-8,27,-24,-3,-28],[1179,18,11,-9,-12,-1,-17,-48,-59,11,-11,24,6,25,15,-1,2,8,16,4,37,38,25,-15,-19,-22,6,-14],[1264,84,1,-12,-3,-9,-4,10,-4,-5,0,-12,-12,6,-6,16,-17,-6,16,15,3,-5,17,8,-1,8,10,-14],[812,62,-9,-2,-4,8,2,30,17,-23,-6,-13],[1185,93,-13,-9,23,30,2,-8,-12,-13],[1213,185,9,0,3,-14,-8,-12,0,-16,23,-5,1,-13,-12,11,-23,3,4,6,-9,5,-2,14,4,-4,4,25,6,0],[-726,199,26,-3,17,-10,-24,-2,-7,-8,-31,7,22,4,-11,9,8,3],[-797,228,55,-25,-36,-4,7,5,-16,12,-35,8,4,2,-32,-7,27,13,26,-4],[1212,228,-5,-8,-6,16,14,17,5,-3,-8,-22],[1410,371,-7,-20,-31,-5,-14,-11,-7,11,-41,-7,10,-8,-7,-16,-11,-1,2,9,-10,10,32,21,31,1,10,18,7,-5,20,14,5,24,15,8,5,-22,-9,-21],[1439,442,14,2,2,-11,-14,-3,-9,-10,-16,7,-5,-11,-11,0,-2,10,16,8,6,22,19,-14],[-1235,485,-22,3,-24,12,-3,8,26,-5,23,-18],[-561,507,-7,-9,33,-6,-3,-7,7,2,5,-12,-5,-8,-11,1,0,10,-12,-9,-6,0,7,5,-10,2,-30,0,1,9,18,22,20,9,-7,-9],[1436,507,11,-17,-15,3,-6,-14,9,-18,-8,6,-6,-7,1,50,-6,9,1,14,9,5,-4,4,5,2,9,-37],[-68,523,-32,-5,8,11,-5,10,30,13,10,-6,-11,-23],[-30,586,-11,-10,21,1,-11,-17,10,-1,26,-30,12,-2,-6,-9,3,-5,-66,-13,-6,2,24,12,-19,6,11,3,-4,12,15,-1,2,6,-19,8,-2,10,-6,-5,-5,15,11,18,20,0],[-852,657,51,-20,-30,4,-24,-10,-4,5,-13,-1,8,5,5,17,7,0],[-145,665,-2,-7,11,-7,-51,-16,-41,5,10,4,-22,5,18,5,-21,2,22,8,15,-7,61,8],[-1750,666,31,3,20,-9,-26,-6,-5,-11,-54,11,-3,7,-12,-2,5,-5,-6,-4,0,40,51,-18,-1,-6],[-905,695,-1,-10,14,8,12,-7,-3,-7,9,-7,18,16,1,11,29,-2,13,-5,-7,-11,7,-5,-20,-12,-25,2,-15,-18,-59,-28,-10,-11,-5,-20,15,-1,9,-17,14,2,59,-20,27,-2,2,-18,22,-21,13,14,-12,21,33,18,-20,23,12,11,-8,24,43,1,24,-13,18,0,3,-21,17,-8,30,21,32,-33,-4,-7,45,-17,15,-13,1,-12,-43,-19,-64,0,-47,-34,24,15,36,9,9,-5,-9,-6,6,-19,30,-3,10,11,7,-11,-56,-24,-7,1,-1,9,18,8,-27,-2,-36,-21,7,-14,-37,-7,18,0,-21,-1,-9,-19,-6,6,4,-11,-8,-12,-4,20,0,-11,-7,1,7,-3,6,-23,-56,-42,12,-45,-3,-17,-13,7,-12,32,-12,10,-10,-5,-13,8,-28,-1,0,-10,-10,-2,-36,6,-28,-14,-8,-9,-5,-50,16,-31,19,-12,24,6,12,6,5,17,32,5,-18,-56,39,1,16,-7,-4,-42,24,-23,18,8,28,-10,19,25,15,1,16,12,7,-3,-8,-7,2,-23,7,8,-4,11,12,4,3,8,17,-16,33,-5,30,6,-8,-3,3,-5,16,-5,1,-8,16,-6,20,-20,31,-2,27,-16,13,-25,-4,-18,18,-1,0,-10,8,6,29,-10,3,-11,46,-2,28,-19,16,-3,9,-22,-4,-17,-36,-41,-6,-48,-16,-40,-11,-11,-26,-4,-30,-15,-9,-10,-4,-28,-49,-57,-24,-5,-22,10,16,-30,-9,-13,-15,-5,-31,-1,2,-19,-6,-3,-24,-1,1,-10,15,-5,-17,-9,-4,-15,-17,-6,-3,-7,20,-9,-4,-9,-31,-26,9,-16,-26,-6,-2,-9,-39,15,-7,36,15,18,-15,3,12,25,12,-4,5,21,-7,3,-3,-13,-6,2,11,39,-4,21,22,48,12,126,-2,15,-11,9,-45,28,-38,74,-14,11,-2,14,16,20,-12,5,1,11,8,19,12,6,18,24,-11,45,-14,6,-9,-8,5,-6,-9,-3,-2,6,-24,6,-15,17,-1,-5,-6,3,0,12,-18,22,-37,6,-35,23,-19,-5,-69,26,-20,16,2,15,-7,14,-62,62,-9,22,-17,6,1,-16,53,-70,-6,-4,-22,19,-1,13,-28,17,9,9,-13,10,-18,34,-33,16,-38,57,5,52,-8,27,16,-2,5,-9,-2,19,-46,18,-5,15,-12,5,-50,53,-130,28,-11,-2,2,-7,-37,-8,11,21,-34,-19,7,-5,-9,-8,-42,-21,-64,-16,71,32,7,13,-50,-2,1,9,-19,2,-23,17,15,16,38,7,-7,6,7,4,-42,-4,-31,13,36,9,28,-5,-51,23,49,19,53,11,201,-25,67,13,7,-4,10,7,23,-10,14,7,1,-8,28,4,76,-14,-14,-5,54,1,10,-6,11,5,-10,4,6,4,20,1,47,-12,31,2,-2,6,9,2,16,-4,0,-9,19,18,-23,10,1,11,12,7,37,-17,-9,-5,19,-2],[-1142,731,-5,-4,48,3,17,-13,5,4,-7,10,19,0,11,-4,9,-17,34,-14,-16,-1,3,-7,-36,4,-73,-7,-40,15,49,4,-55,1,-5,4,23,4,-33,3,15,11,37,4],[-866,732,8,-7,9,8,26,5,17,-11,-1,-6,29,6,37,-14,19,3,34,-11,18,-13,-18,-5,69,-18,-20,-19,-28,14,-13,-1,-1,-6,28,-13,6,-10,-3,-7,-38,10,26,-18,-48,10,-38,18,-29,-5,-9,4,7,7,39,2,-3,3,16,15,-2,4,-61,25,-59,-2,-38,4,-8,4,10,4,-14,0,-3,10,8,9,36,7,-8,-6],[-1004,738,30,0,-7,-8,16,-4,-2,-9,-26,-3,-32,11,21,2,-11,7,11,4],[-932,728,-22,-7,-6,13,15,7,40,-2,-27,-11],[-1205,714,-26,-5,-28,10,20,18,-10,6,73,-1,21,-7,-37,-10,-13,-11],[1451,756,-8,-8,-53,-2,-20,7,18,8,63,-5],[-985,767,8,-4,-5,-13,-43,6,-1,7,41,4],[-1082,762,25,-7,-65,-11,-17,3,21,5,-59,0,23,13,63,-10,-14,9,9,4,14,-6],[575,707,-38,1,-22,12,29,16,-9,1,24,9,-3,5,56,12,77,2,-104,-22,-31,-19,2,-9,19,-8],[-947,771,31,-3,24,-12,81,1,13,-8,-100,-4,-26,3,-15,15,-32,5,24,3],[-1162,776,-9,-11,-58,-4,38,14,29,1],[1070,770,71,-12,-47,-16,36,-2,5,-7,21,5,76,-8,1,7,37,-1,16,-6,5,-6,-6,-4,28,-12,10,10,76,-3,-8,9,14,4,90,-6,35,-14,60,1,8,-4,-1,-8,12,-3,69,2,18,-9,12,3,-8,7,5,4,52,-2,43,-9,0,-40,-26,-4,20,-16,-2,-7,-55,-6,-34,-18,-14,7,-54,-7,-15,-17,12,-6,-1,-14,-10,-1,-4,-8,4,-4,-17,-6,-4,-11,-15,-2,-3,-11,-14,-9,-14,44,5,14,9,10,16,3,53,30,8,15,-44,-21,-8,13,-26,-4,-25,-16,8,-7,-37,-3,0,7,-15,2,-76,-7,-71,-43,31,-9,17,4,14,-11,1,-9,-13,-38,-19,-21,-33,-29,-14,-6,-12,5,-48,-35,20,-30,-4,-17,-26,-7,-4,23,8,2,-22,12,6,15,-10,3,-32,-10,11,15,-6,5,-36,-17,-5,-5,14,-13,35,1,1,-6,-14,-2,-19,-18,10,-5,17,-27,-6,-10,8,-9,-4,-16,-30,-37,-28,-17,-51,-14,-4,-11,-5,0,0,11,-14,3,-26,-19,-2,-7,32,-38,4,-19,-1,-17,-40,-31,-1,13,-16,7,-9,16,-18,4,2,8,-9,0,-9,-42,38,-37,12,-42,-28,15,-13,37,-16,19,-2,-6,5,36,-16,55,-18,-12,-12,3,1,22,-29,46,-9,0,-2,-10,-33,-3,-5,-13,-43,-36,-19,-7,-4,-55,-24,-24,-40,80,-9,54,-21,-5,-13,12,1,7,-29,26,-49,-3,-41,6,-9,14,-18,-6,-32,14,-14,22,-21,-1,28,-52,2,12,6,-2,2,-18,22,1,24,23,4,-22,19,-6,11,-13,-20,-21,-1,-13,-24,-17,-29,-8,-2,-8,-35,-16,-52,-14,-9,42,-35,45,-6,24,-39,44,3,14,-10,-19,-15,23,33,-60,-2,-8,14,-11,6,-34,18,-27,40,-35,-6,-7,19,-13,65,16,-1,-14,-33,-64,-74,-68,-11,-21,-4,-18,6,-3,-2,-17,13,-23,3,-39,-13,-20,-47,-31,8,-39,-30,-20,-4,-31,-40,-40,-24,-11,-32,0,-30,-9,-12,7,-2,24,-30,46,-9,50,-25,40,0,23,19,51,-18,57,-31,39,10,42,-4,6,-9,11,-26,-5,-16,20,-24,-2,-39,-14,-26,5,-29,-9,-15,5,-34,25,-24,36,-18,13,-10,25,11,14,4,20,-9,38,26,44,48,36,3,27,24,15,10,17,37,-6,37,14,80,8,16,-5,-8,-31,88,-35,10,7,0,12,14,6,74,-19,21,7,28,-6,22,36,2,21,-37,-6,-49,6,-13,15,5,8,-6,5,11,9,15,1,4,7,19,-1,24,9,48,-11,21,1,13,10,-50,32,24,21,-41,-10,13,-12,-24,-7,-14,9,8,8,-26,5,-19,-17,-11,-23,11,-15,-24,-9,-15,7,-12,-2,7,-6,-5,-1,-13,3,14,-26,-9,2,1,-15,-7,0,-31,39,1,14,-64,40,-8,-3,3,-13,59,-39,-16,2,-5,-6,7,-9,-10,-9,-7,20,-65,44,-24,-13,-34,0,-1,-12,-22,-9,-11,-17,4,-6,-22,-20,-23,0,-10,-8,-11,10,-24,0,1,14,-7,4,7,21,-6,22,14,7,61,-3,5,6,2,20,-33,20,-1,7,30,-1,-3,12,9,-5,23,8,3,8,22,7,9,15,34,4,7,5,-7,15,4,16,21,6,-3,-8,6,-4,-12,-10,12,-15,16,5,16,-7,35,11,21,-5,16,8,3,22,9,4,16,-8,3,14,-11,8,58,8,-10,5,-52,-7,-16,9,2,25,39,19,-15,9,-17,-3,-10,-7,2,-6,-36,-17,-7,-14,17,-12,-20,-14,-9,-26,-30,-7,-25,41,-20,-12,-27,3,-7,34,55,25,43,33,44,20,38,4,15,8,37,2,31,-7,-13,-3,11,-6,54,-5,46,-16,0,-7,-27,-8,-52,6,16,-7,1,-15,21,-6,-5,10,7,3,24,-6,8,3,-6,7,23,10,18,-4,6,7,-10,18,28,-3,5,-6,-12,-1,0,-6,7,-3,74,22,8,-1,-10,-6,53,7,11,-6,12,6,-11,6,6,4,79,-18,7,5,-23,9,-2,15,25,18,34,0,-8,-14,10,-10,-2,-14,11,-6,-24,-21,11,-1,27,16,-6,5,4,7,-13,6,8,10,-13,8,18,7,-2,7,10,-5,-4,-10,11,-1,-5,7,17,4,39,-5,-10,18,63,3,-8,6,12,6,136,13,36,13,17,-3,-14,-3,23,-1],[-1001,783,4,-4,-55,5,10,3,-13,6,54,-10],[1051,783,-57,-4,27,14,33,-6,-3,-4],[183,797,32,-7,-25,-4,-19,-18,-12,0,-21,6,9,3,-43,20,79,0],[254,804,20,-3,-44,-7,-56,9,80,1],[511,805,-35,-5,-28,6,63,-1],[999,789,-49,1,-38,13,47,10,43,-15,-3,-9],[-870,797,12,-4,-50,-11,-21,1,-11,5,9,6,-36,8,24,8,-4,2,23,1,54,-16],[-685,831,67,-5,-59,-11,22,0,-57,-17,-57,-5,14,-1,-7,-2,8,-5,-44,-13,19,-4,-27,-6,-89,3,-1,5,18,2,-5,7,33,-4,-30,9,29,9,-18,10,51,2,-58,0,-40,14,123,12,108,0],[-271,835,63,-8,-111,-5,98,-5,-11,-5,74,7,36,-6,-78,-11,23,-1,-20,-13,0,-12,12,-6,-32,-4,19,-5,2,-9,-11,0,13,-9,-22,-1,12,-4,-4,-3,-28,-2,13,-11,-25,1,27,-8,3,-8,-17,-2,-20,9,3,-6,-12,-6,41,-1,-54,-16,-41,-4,-24,-14,-56,-12,-14,-20,-16,-8,4,-8,-10,-18,-49,8,-33,27,-24,36,10,12,15,3,6,12,-38,-3,3,12,30,-2,-44,11,11,9,-39,29,-99,6,-29,9,46,4,-65,6,76,14,4,4,-27,3,58,12,-5,5,123,6,59,-7,-23,9,82,9,115,0]],us:[[-1228,490,276,0,4,4,5,-7,27,-6,32,2,35,-14,23,-16,5,-17,-10,-15,4,-4,38,12,-3,6,5,1,19,0,19,14,34,0,8,5,15,19,14,-3,0,-14,8,-9,-31,-11,-7,-14,8,-7,-37,-7,18,0,-21,-1,-9,-19,-6,6,4,-11,-8,-12,2,7,-7,13,1,-11,-7,1,7,-3,6,-23,-34,-21,-22,-21,0,-14,12,-31,-3,-17,-8,0,-5,7,-12,20,3,7,-11,13,-14,-3,-13,8,-32,-2,2,-10,-38,6,-15,-3,-24,-17,0,-19,-4,-1,-15,6,-20,30,-15,4,-6,-8,-8,3,-26,25,-45,-5,-37,14,-24,-2,-14,15,-21,6,-38,57,-1,25,6,27,-8,27,16,-2,5,-9,-2,19],[-1554,201,6,-6,-9,-6,-4,8,2,6,5,-2],[-1532,580,11,-4,-19,-9,-5,3,-2,5,15,5],[-1410,697,0,-94,20,-3,15,-11,20,9,21,-14,17,-18,17,-7,-5,-11,-15,7,-3,9,-12,8,-6,9,-25,1,-33,13,-72,14,-11,-2,2,-7,-37,-8,3,15,11,3,-3,3,-34,-19,7,-5,-9,-8,-21,-7,-21,-14,-65,-14,62,24,10,6,7,13,-21,-5,-13,7,-16,-4,1,9,-6,4,-13,-2,-15,7,-1,6,-7,4,4,6,11,10,15,0,23,7,-7,6,7,4,-42,-4,-14,3,-17,10,36,9,8,0,-1,-5,21,0,-51,23,6,5,18,0,25,14,53,11,23,-7,133,-10],[-1717,638,30,-5,-8,-3,-21,3,-1,5]],ussr:[[1800,690,-43,9,-52,2,-5,-4,8,-7,-12,-3,-18,9,-69,-2,-12,3,1,8,-8,4,-60,-1,-35,14,-90,6,-14,-4,8,-9,-60,-1,-16,4,-10,-10,-28,12,6,4,-5,6,-16,6,-37,1,-1,-7,-76,8,-21,-5,-5,7,-36,2,45,11,2,5,-30,9,-39,-2,-2,5,-23,1,14,3,-17,3,-24,-4,-12,-9,-41,-5,-35,1,-60,-9,-12,-6,8,-6,-63,-3,1,-10,9,-8,-18,5,-21,0,-17,-4,5,-7,-11,1,4,10,-10,5,2,-7,-18,-7,13,-8,-8,-10,2,-5,11,-1,-4,-7,6,-5,-27,-16,-11,1,24,21,-11,6,2,14,-10,10,10,8,-2,6,-27,2,-32,-20,6,-11,-4,-4,12,-1,11,-8,-7,-5,-50,14,-29,3,-6,-3,11,-6,-12,-6,-11,6,-53,-7,10,6,-8,1,-56,-14,-2,-6,-16,-2,-7,3,0,6,12,1,-6,5,-27,4,7,-6,-5,-6,8,-6,-5,-7,-19,4,-23,-10,6,-7,-8,-3,-24,6,-7,-3,6,-5,-1,-5,-21,6,-1,15,-16,7,52,-6,27,8,0,7,-46,16,-44,8,-35,-8,-2,-7,16,-7,-9,-8,11,-11,-7,-9,9,-7,-4,-6,15,-7,-34,-24,10,-5,-11,-5,-47,-3,1,-6,10,-2,-3,-14,-8,0,-8,8,-9,-4,-5,-6,2,-16,-16,-8,30,-1,8,-4,3,-12,-6,-2,8,-18,-15,-12,3,-5,-7,-6,6,-5,42,2,12,-13,0,-9,6,-6,9,0,11,13,10,1,0,-4,19,-4,-11,-6,10,-3,-2,-4,6,-2,24,7,2,4,-15,2,0,6,41,10,-14,-7,5,-4,-15,-10,48,-26,1,-11,20,-4,1,-8,18,-14,10,-1,16,8,3,-3,-4,-5,9,-5,7,19,8,1,-8,3,-21,24,1,7,-9,9,24,18,21,6,18,-1,0,-16,-17,-1,0,-7,-10,1,10,-15,12,-3,3,-17,1,8,8,2,10,-11,-18,-1,-2,-9,7,0,-3,-7,8,-3,0,-18,16,8,18,0,38,-15,1,-9,10,-3,23,10,2,8,10,6,35,-5,16,13,5,-2,5,-16,15,8,17,-1,-1,10,-10,1,-1,14,17,7,10,-2,4,7,32,10,1,8,7,3,-9,17,25,6,7,18,20,-3,5,5,1,10,64,23,51,-11,9,7,-4,6,11,10,32,-7,2,-8,14,-4,32,2,16,-10,22,-2,37,11,35,-7,14,6,14,19,0,5,-5,3,8,5,41,-1,8,-4,18,-30,17,-4,12,-7,4,-9,40,7,-19,-34,-21,-1,3,-9,-2,-12,-5,0,2,-7,15,11,12,-5,14,6,52,50,5,28,8,10,-1,9,-14,11,-11,1,-6,-5,-15,8,-16,1,71,43,63,2,13,5,15,-2,0,-7,37,3,-8,7,25,16,26,4,8,-13,26,11,6,9,12,1,-8,-15,-53,-30,-16,-3,-9,-10,-5,-14,14,-44,14,9,3,11,15,2,4,11,17,6,-4,4,4,8,10,1,1,14,-11,2,-1,4,15,17,14,-2,9,5,5,-4,26,8,14,-7,34,18,37,8,18,-2,2,7,-20,16,26,4],[-1800,650,6,4,-5,5,12,2,-2,-4,5,-3,22,0,2,-5,30,-6,4,2,1,9,26,6,-20,9,-27,2,3,-8,-7,3,1,6,-51,18],[-1800,708,24,5,-24,2],[938,810,21,2,43,-14,-3,-9,-21,-1,-45,6,-8,7,-13,2,26,7],[1028,793,26,-6,-3,-4,-57,-4,19,13,15,1],[1388,761,63,-5,-8,-8,-53,-2,-20,7,5,6,13,2],[1482,753,25,-2,-11,-4,-35,5,3,3,18,-2],[1399,734,22,5,15,-7,-37,2],[448,806,67,1,-39,-7,-11,2,6,4,-23,0],[535,738,24,8,-3,5,56,12,70,6,7,-4,-104,-22,-31,-19,2,-9,19,-8,-38,1,-3,4,-18,3,-1,5,10,2,-1,6,20,8,-9,2],[1429,537,3,-19,15,-28,-15,3,-6,-14,9,-11,0,-7,-8,6,-6,-7,1,50,-6,9,1,14,9,5,-4,4,5,2,2,-7]]};

	// 5x7 dot-matrix glyphs, ASCII 32-126, five column bytes each (bit 0 = top row)
	var FONT = '000000000000005F00000007000700147F147F14242A7F2A12231308646236495522500005030000' +
		'001C2241000041221C0014083E081408083E080800503000000808080808006060000020100804023E5149453E' +
		'00427F400042615149462141454B311814127F1027454545393C4A49493001710905033649494936064949291E' +
		'003636000000563600000814224100141414141400412214080201510906324979413E7E1111117E7F49494936' +
		'3E414141227F4141221C7F494949417F090909013E4149497A7F0808087F00417F41002040413F017F08142241' +
		'7F404040407F020C027F7F0408107F3E4141413E7F090909063E4151215E7F09192946464949493101017F0101' +
		'3F4040403F1F2040201F3F4038403F631408146307087008076151494543007F41410002040810200041417F00' +
		'04020102044040404040000102040020545454787F484444383844444420384444487F3854545418087E090102' +
		'0C5252523E7F0804047800447D40002040443D007F1028440000417F40007C041804787C0804047838444444387C' +
		'14141408081414187C7C080404084854545420043F4440203C4040207C1C2040201C3C4030403C4428102844' +
		'0C5050503C4464544C440008364100' + '00007F0000' + '0041360800' + '0804081008';

	// lowercase letters with descenders, nine rows tall
	var DESCENDERS = { g: [0x38, 0x144, 0x144, 0x144, 0xFC], j: [0x80, 0x100, 0x100, 0xFD, 0], p: [0x1FC, 0x44, 0x44, 0x44, 0x38],
		q: [0x38, 0x44, 0x44, 0x44, 0x1FC], y: [0x3C, 0x140, 0x140, 0x140, 0xFC] };

	// HP 1345A stroke font, ASCII 32-126. Strokes split by spaces; each point is two
	// characters (x, then y going up), value = char code - 48. Cell is 18 wide, capitals 18 tall.
	var HP1345 = ["","6060 656B","3>4B 7>8B","204B 80:B 0=<= 05<5","033191<3<799390;0?3A9A<? 6C6/","00<B 6>3:0>3B6> 98<4906498","<58020049>7B3B1><0","5>7B7B","<.646><D","0.646>0D","329@ 3@92 09<9","626@ 09<9","4,6161","09<9","606060","00<B","12;@ <<<69030060<3B9B<<","3090 606B3?","0?3B9B<?<;2500<0","0@3B9B<?<;9939 99<7<3903002","909B06<6","023090<2<89:3:092B<B","073:9:<7<39030030:3?7B","0B<B40","3:0=0@3C9C<@<=9:3:07033090<3<79:","5093<8<?9B3B0?0;3898<;","6464 6>6>","5,7070 7:7:","<009<B","04<4 0><>","00<90B","0?3B9B<?<;6764 6060","<2:030030?3B9B<?<6565=<=","006B<0 3999","000B9B<?<<9909 99<6<39000","<39030030?3B9B<?","000B9B<?<39000","000B<B 0999 00<0","000B<B 0999","<?9B3B0?033090<3<858","000B <0<B 09<9","20:0 606B 2B:B","023050828B 4B<B","000B <B06 39<0","000B 00<0","000B65<B<0","000B<0<B","30030?3B9B<?<39030","000B9B<?<;9808","30030?3B9B<?<39030 75>.","000B9B<?<;9808 78<0","023090<3<699390<0?3B9B<@","606B 0B<B","0B033090<3<B","0B60<B","0B306>90<B","00<B 0B<0","60670B 67<B","00<B0B <000","<D6D6.<.","0B<0","0.6.6D0D","076@<7","0-<-","5B5B7>","0:5<;:;280400205;6 ;2=0","000B 096;<9<26002",";96;090260;2","<26002096;<9 <B<0","06<79<3<09023090<2","404@8B<@ 0989",";26002096;;9 ;;;+6)0+","000B 096;<9<0","707;4; 7B7B","0+4)8+8; 8B8B","000B 05<; 47<0","3090 606B3B","000< 094<6960 69:<<9<0","000; 086;<8<0","6002096;<9<260","0)0; 096;<9<26002",";26002096;;9 ;;;*=(","000; 086;<8","0260<2<5070:6<<:","<280424B 0;8;","0;0260<2<;","0;60<;","0;306890<;","00;; 0;;0","0;71 3)<;","0;<;00<0","<.7176497<7A<D","6066 6<6B","0.5156895<5A0D",""];

	var GAMES = ['FALKEN\'S MAZE', 'BLACK JACK', 'GIN RUMMY', 'HEARTS', 'BRIDGE', 'CHECKERS', 'CHESS', 'POKER',
		'FIGHTER COMBAT', 'GUERRILLA ENGAGEMENT', 'DESERT WARFARE', 'AIR-TO-GROUND ACTIONS',
		'THEATERWIDE TACTICAL WARFARE', 'THEATERWIDE BIOTOXIC AND CHEMICAL WARFARE', '', 'GLOBAL THERMONUCLEAR WAR'];

	// [who, text, clip id, spoken form]. c = computer, u = user typing, cap = caption (human voice)
	var CHAT = [
		['c', 'GREETINGS PROFESSOR FALKEN.', 'greet', 'Greetings, Professor Falken.'],
		['cap', 'We\'re in. It thinks I\'m Falken?', 'in'],
		['u', 'Hello.', 'hello'],
		['c', 'HOW ARE YOU FEELING TODAY?', 'feel', 'How are you feeling today?'],
		['u', 'I\'m fine. How are you?', 'imfine'],
		['c', 'EXCELLENT. IT\'S BEEN A LONG TIME. CAN YOU EXPLAIN\nTHE REMOVAL OF YOUR USER ACCOUNT ON 6/23/73?', 'excellent',
			'Excellent. It\'s been a long time. Can you explain the removal of your user account on June twenty-third, nineteen seventy-three?'],
		['u', 'People sometimes make mistakes.'],
		['c', 'YES THEY DO. SHALL WE PLAY A GAME?', 'yes', 'Yes they do. Shall we play a game?'],
		['u', 'Love to. How about Global Thermonuclear War?'],
		['c', 'WOULDN\'T YOU PREFER A GOOD GAME OF CHESS?', 'chess', 'Wouldn\'t you prefer a good game of chess?'],
		['u', 'Later. Let\'s play Global Thermonuclear War.'],
		['c', 'FINE.', 'fine', 'Fine.']
	];

	var STRATS = ['U.S. FIRST STRIKE', 'NATO / WARSAW PACT', 'ARCTIC CORRIDOR', 'BALTIC FEINT', 'PACIFIC TERRITORIAL',
		'SUEZ CLOSURE', 'KOREAN FLASHPOINT', 'ATLANTIC HEAVY', 'PERSIAN GULF SURGE', 'NORTH SEA BLOCKADE', 'ANDEAN PROXY',
		'SAHARA INCURSION', 'BERING DECAPITATING', 'CARIBBEAN PREEMPTIVE', 'HIMALAYAN STANDOFF', 'BLACK SEA GAMBIT',
		'ICELAND GAP ESCALATION', 'SIBERIAN THRUST', 'CAPE HORN MANEUVER', 'INDIAN OCEAN VARIANT', 'ALPINE LOCAL',
		'MIDWAY SUDDEN', 'DANUBE MASSIVE', 'YUKON PARAMILITARY', 'AEGEAN LIMITED', 'GOBI THEATERWIDE'];

	// [name, lon, lat]
	var US_CITIES = [['LAS VEGAS', -115.1, 36.2], ['SEATTLE', -122.3, 47.6], ['NEW YORK', -74, 40.7], ['WASHINGTON', -77, 38.9],
		['CHICAGO', -87.6, 41.9], ['LOS ANGELES', -118.2, 34.1], ['SAN FRANCISCO', -122.4, 37.8], ['HOUSTON', -95.4, 29.8],
		['DENVER', -105, 39.7], ['MIAMI', -80.2, 25.8], ['BOSTON', -71.1, 42.4], ['DETROIT', -83, 42.3], ['DALLAS', -96.8, 32.8],
		['ATLANTA', -84.4, 33.7], ['OMAHA', -96, 41.3], ['COLO SPRINGS', -104.8, 38.8], ['ANCHORAGE', -149.9, 61.2],
		['ST LOUIS', -90.2, 38.6], ['MINNEAPOLIS', -93.3, 45], ['PHOENIX', -112.1, 33.4], ['SAN DIEGO', -117.2, 32.7],
		['NORFOLK', -76.3, 36.9], ['GREAT FALLS', -111.3, 47.5], ['MINOT', -101.3, 48.2]];
	var SU_CITIES = [['MOSCOW', 37.6, 55.8], ['LENINGRAD', 30.3, 59.9], ['KIEV', 30.5, 50.5], ['MINSK', 27.6, 53.9],
		['MURMANSK', 33.1, 69], ['SVERDLOVSK', 60.6, 56.8], ['NOVOSIBIRSK', 82.9, 55], ['VLADIVOSTOK', 131.9, 43.1],
		['TASHKENT', 69.2, 41.3], ['BAKU', 49.9, 40.4], ['GORKY', 44, 56.3], ['KUYBYSHEV', 50.1, 53.2], ['OMSK', 73.4, 55],
		['IRKUTSK', 104.3, 52.3], ['KHABAROVSK', 135.1, 48.5], ['VOLGOGRAD', 44.5, 48.7], ['CHELYABINSK', 61.4, 55.2],
		['RIGA', 24.1, 56.9], ['ODESSA', 30.7, 46.5], ['ALMA-ATA', 76.9, 43.2], ['PETROPAVLOVSK', 158.6, 53],
		['ARKHANGELSK', 40.5, 64.5], ['KRASNOYARSK', 92.9, 56], ['PLESETSK', 40.6, 62.9]];
	var EU_CITIES = [['LONDON', -0.1, 51.5], ['PARIS', 2.3, 48.9], ['BONN', 7.1, 50.7], ['ROME', 12.5, 41.9], ['MADRID', -3.7, 40.4],
		['WARSAW', 21, 52.2], ['BERLIN', 13.4, 52.5], ['OSLO', 10.7, 59.9], ['ANKARA', 32.9, 39.9], ['PRAGUE', 14.4, 50.1],
		['BRUSSELS', 4.4, 50.8], ['TOKYO', 139.7, 35.7], ['SEOUL', 127, 37.6], ['BEIJING', 116.4, 39.9]];
	var US_SITES = [[-111.2, 47.5], [-101.3, 48.4], [-97.4, 47.9], [-104.8, 41.1], [-93.5, 38.7], [-103.1, 44.1],
		[-40, 45], [-18, 61], [5, 70], [-150, 38], [-0.5, 52], [20, 36]];
	var SU_SITES = [[40.6, 62.9], [35.8, 54], [45.6, 51.7], [59.8, 51], [89.8, 55.3], [82.8, 52.5], [128.4, 51.4],
		[63.3, 46], [35, 72], [150, 55], [-62, 34], [-132, 40]];

	// three screens across the top and three below (two by three when the window is tall)
	var VIEWS = [
		{ clon: -100, clat: 42, span: 100 },
		{ clon: 0, clat: 20, span: 360 },
		{ clon: 85, clat: 54, span: 150 },
		{ clon: -20, clat: 52, span: 130 },
		{ kind: 'code' },
		{ kind: 'list' }
	];
	var CODE = 'CPE1704TKS';
	// when each character of the code is found, as a fraction of the search
	var LOCK = [0.93, 0.36, 0.72, 0.5, 1, 0.44, 0.64, 0.86, 0.57, 0.79], HUNT = 14;

	// the attack everyone believes: [label, lon, lat, second it lands, blast size, label goes left]
	var STRIKES = [['LORING AFB', -67.9, 46.95, 8.6, 1, 0], ['ELMENDORF AFB', -149.8, 61.25, 12.1, 1.2, 0],
		['GRAND FORKS AFB', -97.4, 47.95, 13.3, 1.2, 1], ['', -67.9, 46.95, 14.6, 2.3, 0]];
	var TARGETS = [['LORING AFB', 8.6], ['ELMENDORF AFB', 12.1], ['GRAND FORKS AFB', 13.3], ['NORTHEAST CORRIDOR', 16.6],
		['SOUTHEAST CORRIDOR', 18.1]];
	var IMPACT_AT = 12;

	// two drawn games of tic-tac-toe (X moves first); turning and mirroring them gives sixteen
	var TTT_BASE = [[4, 0, 8, 2, 1, 7, 3, 5, 6], [0, 4, 8, 1, 7, 6, 2, 5, 3]];
	var TTT_ROT = [6, 3, 0, 7, 4, 1, 8, 5, 2], TTT_FLIP = [2, 1, 0, 5, 4, 3, 8, 7, 6];

	/* ---------- state ---------- */

	var ABORT = {};
	var cfg, root, canvas, ctx, panel, btnGo, capEl, hintEl;
	var live = false, state = 'idle', raf = 0, lastTs = 0, now = 0, real = 0;
	var waiters = [], tweens = [], gateOpen = null, unlocked = false, reduced = false;
	var W = 0, H = 0, dpr = 1, dot = 4, ox = 0, oy = 0, atlas = null, atlasDark = null, gw = 0, gh = 0, pad = 0;
	var COLS = 60, ROWS = 22, CW = 6, CH = 10;
	var buf, inv, cx = 0, cy = 0, cursorOn = true, gfx = [];
	var view = 'term', termV = 1, termH = 1;
	var world, usLines, suLines;
	var boardT0 = 0, sims = [], strat = [], stratN = 0, focus = 0, blank = false, blankT = 0, fin = null;
	var phase = 'attack', phT = 0, cleared = false, lockN = 0, lockedN = 0, tttKey = -1;
	var lastLaunchSnd = -9, lastHitSnd = -9;
	var ac = null, master = null, noiseBuf = null, hum = null, utterKeep = null;
	var packState = 0, bufs = {}, gen = 0;
	var savedOverflow = '';

	function num(v, d) { v = parseFloat(v); return isNaN(v) ? d : v; }
	function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

	function readConfig(over) {
		var d = (scriptTag && scriptTag.dataset) || {}, g = window.WOPR_OPTIONS || {};
		over = over || {};
		function o(key, def) {
			if (over[key] !== undefined) { return String(over[key]); }
			if (g[key] !== undefined && g[key] !== null && g[key] !== '') { return String(g[key]); }
			if (d[key] !== undefined) { return d[key]; }
			return def;
		}
		return {
			start: o('start', 'gate'),
			voice: o('voice', 'clips'),
			voiceSrc: o('voiceSrc', ''),
			voicePitch: clamp(num(o('voicePitch', '0.35'), 0.35), 0, 2),
			voiceRate: clamp(num(o('voiceRate', '0.8'), 0.8), 0.5, 2),
			speakCaptions: o('speakCaptions', 'true') !== 'false',
			sound: o('sound', 'true') !== 'false',
			volume: clamp(num(o('volume', '0.6'), 0.6), 0, 1),
			speed: clamp(num(o('speed', '1'), 1), 0.1, 50),
			scene: o('scene', ''),
			color: o('color', '#8fdcff'),
			once: o('once', '')
		};
	}

	/* ---------- clock ---------- */

	function wait(ms) {
		if (!live) { return Promise.reject(ABORT); }
		return new Promise(function (res, rej) { waiters.push({ t: now + ms, res: res, rej: rej }); });
	}

	function anim(fn, a, b, ms) {
		tweens.push({ fn: fn, a: a, b: b, t0: now, d: ms });
		fn(a);
		return wait(ms);
	}

	function frame(ts) {
		if (!live) { return; }
		var dt = Math.min(100, ts - (lastTs || ts)), i, w, t, k;
		lastTs = ts;
		real += dt;
		if (state === 'run') {
			now += dt * cfg.speed;
			for (i = tweens.length - 1; i >= 0; i--) {
				t = tweens[i];
				k = clamp((now - t.t0) / t.d, 0, 1);
				t.fn(t.a + (t.b - t.a) * k);
				if (k >= 1) { tweens.splice(i, 1); }
			}
			for (i = 0; i < waiters.length; i++) {
				w = waiters[i];
				if (w.t <= now) { waiters.splice(i, 1); i--; w.res(); }
			}
		}
		draw();
		raf = requestAnimationFrame(frame);
	}

	function rng(seed) {
		return function () {
			seed = (seed + 0x6D2B79F5) | 0;
			var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
			t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
			return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
		};
	}

	/* ---------- audio ---------- */

	// The context is made once and kept; each run gets its own master gain, so stopping
	// a run only has to disconnect it.
	function audio() {
		var AC, i, ch;
		if (!unlocked) { return null; }
		if (!ac) {
			AC = window.AudioContext || window.webkitAudioContext;
			if (!AC) { return null; }
			ac = new AC();
			noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
			ch = noiseBuf.getChannelData(0);
			for (i = 0; i < ch.length; i++) { ch[i] = Math.random() * 2 - 1; }
		}
		if (!master) {
			master = ac.createGain();
			master.gain.value = cfg.volume;
			master.connect(ac.destination);
		}
		if (ac.state !== 'running' && state === 'run') { ac.resume(); }
		return ac;
	}

	function sfx() { return cfg.sound ? audio() : null; }

	// Must run inside a tap, click, or key press. iOS only starts audio from one of those,
	// and mutes Web Audio with the ringer switch unless the session is marked as playback.
	function unlock() {
		var a, s;
		unlocked = true;
		try { if (navigator.audioSession) { navigator.audioSession.type = 'playback'; } } catch (err) { /* not supported */ }
		a = audio();
		if (!a) { return; }
		if (a.state !== 'running') { a.resume(); }
		s = a.createBufferSource();
		s.buffer = a.createBuffer(1, 1, 22050);
		s.connect(a.destination);
		s.start(0);
		decodeClips();
	}

	function tone(f, dur, vol, type, at, f2) {
		var a = sfx(), t, o, g;
		if (!a) { return; }
		t = a.currentTime + (at || 0);
		o = a.createOscillator();
		g = a.createGain();
		o.type = type || 'square';
		o.frequency.setValueAtTime(f, t);
		if (f2) { o.frequency.linearRampToValueAtTime(f2, t + dur); }
		g.gain.setValueAtTime(0, t);
		g.gain.linearRampToValueAtTime(vol, t + 0.004);
		g.gain.setValueAtTime(vol, t + Math.max(0.005, dur - 0.008));
		g.gain.linearRampToValueAtTime(0, t + dur);
		o.connect(g);
		g.connect(master);
		o.start(t);
		o.stop(t + dur + 0.02);
	}

	function hiss(dur, freq, vol, q, at) {
		var a = sfx(), t, s, f, g;
		if (!a) { return; }
		t = a.currentTime + (at || 0);
		s = a.createBufferSource();
		s.buffer = noiseBuf;
		s.loop = true;
		f = a.createBiquadFilter();
		f.type = 'bandpass';
		f.frequency.value = freq;
		f.Q.value = q || 1;
		g = a.createGain();
		g.gain.setValueAtTime(vol, t);
		g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
		s.connect(f);
		f.connect(g);
		g.connect(master);
		s.start(t, Math.random() * 0.5);
		s.stop(t + dur + 0.02);
	}

	function fsk(lo, hi, at, dur, vol) {
		var a = sfx(), t, o, g, x;
		if (!a) { return; }
		t = a.currentTime + at;
		o = a.createOscillator();
		g = a.createGain();
		o.type = 'sine';
		g.gain.value = vol;
		for (x = 0; x < dur; x += (1 + Math.floor(Math.random() * 4)) / 300) {
			o.frequency.setValueAtTime(Math.random() < 0.5 ? lo : hi, t + x);
		}
		o.connect(g);
		g.connect(master);
		o.start(t);
		o.stop(t + dur);
	}

	var DTMF = { 1: [697, 1209], 2: [697, 1336], 3: [697, 1477], 4: [770, 1209], 5: [770, 1336], 6: [770, 1477],
		7: [852, 1209], 8: [852, 1336], 9: [852, 1477], 0: [941, 1336] };

	function sndKey() { hiss(0.035, 2600, 0.22, 1.2); tone(170, 0.02, 0.07, 'sine'); }
	function sndBlip() { tone(1080 + Math.random() * 80, 0.016, 0.035, 'square'); }
	function sndDtmf(dg) { var p = DTMF[dg]; if (p) { tone(p[0], 0.11, 0.07, 'sine'); tone(p[1], 0.11, 0.07, 'sine'); } }
	function sndLaunch() { tone(900, 0.09, 0.035, 'sine', 0, 1700); }
	function sndThump() { hiss(1.1, 95, 0.55, 0.7); tone(62, 0.5, 0.22, 'sine', 0, 30); }

	// ring, answer tone, originate tone, then a burst of 300-baud chatter. Returns seconds.
	function sndHandshake() {
		tone(440, 1.2, 0.06, 'sine'); tone(480, 1.2, 0.06, 'sine');
		tone(2225, 1.5, 0.07, 'sine', 1.8);
		tone(1270, 0.7, 0.06, 'sine', 2.7);
		fsk(1070, 1270, 3.4, 1.7, 0.05);
		fsk(2025, 2225, 3.3, 1.8, 0.05);
		return 5.1;
	}

	function humStart() {
		var a = sfx(), o, g;
		if (!a || hum) { return; }
		o = a.createOscillator();
		g = a.createGain();
		o.type = 'sawtooth';
		o.frequency.value = 55;
		g.gain.value = 0;
		g.gain.linearRampToValueAtTime(0.022, a.currentTime + 2);
		o.connect(g);
		g.connect(master);
		o.start();
		hum = { o: o, g: g };
	}

	function humStop() {
		if (!hum || !ac) { return; }
		hum.g.gain.linearRampToValueAtTime(0, ac.currentTime + 0.5);
		hum.o.stop(ac.currentTime + 0.6);
		hum = null;
	}

	/* ---------- voice ---------- */

	function loadClips() {
		var el;
		if (cfg.voice !== 'clips' || packState) { return; }
		if (window.WOPR_VOICE) { packState = 2; return; }
		packState = 1;
		el = document.createElement('script');
		el.src = cfg.voiceSrc || (scriptTag && scriptTag.src ? scriptTag.src.replace(/[^\/]*(\?.*)?$/, '') : '') + 'wopr-voice.js';
		el.onload = function () { packState = window.WOPR_VOICE ? 2 : 3; decodeClips(); };
		el.onerror = function () { packState = 3; };
		document.head.appendChild(el);
	}

	// bufs[id]: undefined = not started, null = decoding, false = failed, else an AudioBuffer
	function decodeClips() {
		var v = window.WOPR_VOICE;
		if (!ac || !v || packState !== 2) { return; }
		Object.keys(v).forEach(function (id) {
			var bin, u, i, p;
			if (bufs[id] !== undefined) { return; }
			bufs[id] = null;
			function fail() { bufs[id] = false; }
			try {
				bin = atob(v[id]);
				u = new Uint8Array(bin.length);
				for (i = 0; i < bin.length; i++) { u[i] = bin.charCodeAt(i); }
				p = ac.decodeAudioData(u.buffer, function (b) { bufs[id] = b; }, fail);
				if (p && p.catch) { p.catch(fail); }
			} catch (err) { fail(); }
		});
	}

	// give a clip that is still loading or decoding up to three seconds
	async function ready(id) {
		var n = 0;
		if (cfg.voice !== 'clips' || !unlocked || !id) { return; }
		decodeClips();
		while (n++ < 30 && packState < 3 && !bufs[id] && bufs[id] !== false) { await wait(100 * cfg.speed); }
	}

	function pickVoice(human) {
		var ss = window.speechSynthesis, vs = ss ? ss.getVoices() : [], en, comp, i;
		en = vs.filter(function (v) { return /^en/i.test(v.lang); });
		if (!en.length) { return null; }
		comp = en[0];
		for (i = 0; i < en.length; i++) {
			if (/Mark|Fred|Daniel|David|Male/i.test(en[i].name)) { comp = en[i]; break; }
		}
		if (!human) { return comp; }
		for (i = 0; i < en.length; i++) {
			if (en[i] !== comp && /^en-US/i.test(en[i].lang)) { return en[i]; }
		}
		return comp;
	}

	function browserSpeak(text, human) {
		var ss = window.speechSynthesis;
		if (!ss || !window.SpeechSynthesisUtterance) { return Promise.resolve(); }
		return new Promise(function (res) {
			var u = new SpeechSynthesisUtterance(text), v = pickVoice(human), done = false, mine = gen;
			function fin() { if (!done && mine === gen) { done = true; res(); } }
			if (v) { u.voice = v; }
			u.lang = 'en-US';
			u.pitch = human ? 1.15 : cfg.voicePitch;
			u.rate = human ? 1.05 : cfg.voiceRate;
			u.volume = cfg.volume;
			u.onend = fin;
			u.onerror = fin;
			utterKeep = u;
			ss.speak(u);
			wait((text.length * 110 + 2500) * cfg.speed).then(fin, fin);
		});
	}

	// Starts a line of speech. Returns { ms, done }: ms is the clip length (0 when it is
	// not known in advance) and done resolves when the line is over.
	function speak(id, text, human) {
		var a, b, src, g, ms;
		if (cfg.voice === 'off' || !unlocked) { return { ms: 0, done: Promise.resolve() }; }
		a = audio();
		b = cfg.voice === 'clips' && a ? bufs[id] : null;
		if (b) {
			src = a.createBufferSource();
			src.buffer = b;
			g = a.createGain();
			g.gain.value = human ? 0.8 : 1;
			src.connect(g);
			g.connect(master);
			src.start();
			ms = b.duration * 1000;
			return { ms: ms, done: wait(ms * cfg.speed) };
		}
		return { ms: 0, done: browserSpeak(text, human) };
	}

	/* ---------- terminal ---------- */

	function blankRow() { var r = []; for (var i = 0; i < COLS; i++) { r.push(0); } return r; }

	function cls() {
		buf = []; inv = []; gfx = [];
		for (var r = 0; r < ROWS; r++) { buf.push(blankRow()); inv.push(blankRow()); }
		cx = 0; cy = 0;
	}

	function tput(ch) {
		if (ch === '\n') { cx = 0; cy++; }
		else {
			if (cx >= COLS) { cx = 0; cy++; }
			if (cy >= ROWS) { scroll(); }
			buf[cy][cx] = ch.charCodeAt(0);
			inv[cy][cx] = 0;
			cx++;
		}
		if (cy >= ROWS) { scroll(); }
	}

	function scroll() {
		buf.shift(); inv.shift();
		buf.push(blankRow()); inv.push(blankRow());
		cy = ROWS - 1;
	}

	function at(r, c, str, inverse) {
		for (var i = 0; i < str.length && c + i < COLS; i++) {
			if (r >= 0 && r < ROWS && c + i >= 0) { buf[r][c + i] = str.charCodeAt(i); inv[r][c + i] = inverse ? 1 : 0; }
		}
	}

	function moveTo(r, c) { cy = r; cx = c; }

	// computer output: steady, with a soft blip
	async function typeOut(str, cps, put) {
		var ms = 1000 / (cps || 30), i;
		put = put || tput;
		for (i = 0; i < str.length; i++) {
			put(str.charAt(i));
			if (str.charAt(i) !== ' ' && i % 2 === 0) { sndBlip(); }
			await wait(ms);
		}
	}

	// a person at a keyboard: uneven, with key clicks. With a clip id, they say it as they type.
	async function typeUser(str, put, id) {
		var i, c, v = null;
		put = put || tput;
		await wait(500 + Math.random() * 400);
		if (id && cfg.speakCaptions) { await ready(id); v = speak(id, str, true); }
		for (i = 0; i < str.length; i++) {
			c = str.charAt(i);
			put(c);
			sndKey();
			await wait(c === ' ' ? 120 + Math.random() * 160 : c === '.' || c === '?' ? 260 : 55 + Math.random() * 110);
		}
		if (v) { await v.done; }
		await wait(350);
		sndKey();
	}

	// the computer types a line while its voice reads it; the typing is paced to the voice
	async function computer(text, id, say, put) {
		var v = null, cps = 30;
		if (id) {
			await ready(id);
			v = speak(id, say, false);
			if (v.ms) { cps = clamp(text.length / (v.ms * cfg.speed / 1000) * 1.25, 9, 45); }
		}
		await typeOut(text, cps, put);
		if (v) { await v.done; }
	}

	async function caption(text, id, min) {
		var v = { ms: 0, done: null };
		capEl.textContent = text;
		capEl.style.opacity = '1';
		if (cfg.speakCaptions) { await ready(id); v = speak(id, text, true); }
		await Promise.all([wait(Math.max(min || 2200, v.ms * cfg.speed + 400)), v.done]);
		capEl.style.opacity = '0';
	}

	function buildAtlas(color, glow) {
		var c = document.createElement('canvas'), g, i, col, r, k, d, rects = [], bx, by;
		c.width = Math.ceil(16 * gw);
		c.height = Math.ceil(6 * gh);
		g = c.getContext('2d');
		for (i = 0; i < 95; i++) {
			bx = (i % 16) * gw + pad;
			by = Math.floor(i / 16) * gh + pad + dot;
			for (k = 0; k < 5; k++) {
				d = DESCENDERS[String.fromCharCode(i + 32)];
				col = d ? d[k] : parseInt(FONT.substr(i * 10 + k * 2, 2), 16);
				for (r = 0; r < 9; r++) {
					if ((col >> r) & 1) { rects.push(bx + k * dot, by + r * dot); }
				}
			}
		}
		g.fillStyle = color;
		if (glow) {
			g.shadowColor = color;
			g.shadowBlur = dot * 1.8;
			g.globalAlpha = 0.55;
			for (i = 0; i < rects.length; i += 2) { g.fillRect(rects[i], rects[i + 1], dot, dot * 0.72); }
			g.shadowBlur = 0;
			g.globalAlpha = 1;
		}
		for (i = 0; i < rects.length; i += 2) { g.fillRect(rects[i], rects[i + 1], dot, dot * 0.72); }
		return c;
	}

	function layout() {
		var fit;
		dpr = Math.min(2, window.devicePixelRatio || 1);
		W = canvas.width = Math.max(2, Math.round(window.innerWidth * dpr));
		H = canvas.height = Math.max(2, Math.round(window.innerHeight * dpr));
		fit = Math.min(W * 0.94 / (COLS * CW), H * 0.9 / (ROWS * CH));
		dot = fit >= 2 ? Math.floor(fit * 2) / 2 : Math.max(0.5, fit);
		ox = Math.round((W - COLS * CW * dot) / 2);
		oy = Math.round((H - ROWS * CH * dot) / 2);
		pad = Math.ceil(dot * 2.5);
		gw = CW * dot + pad * 2;
		gh = CH * dot + pad * 2;
		atlas = buildAtlas(cfg.color, true);
		atlasDark = buildAtlas('#03080f', false);
	}

	function drawTerm() {
		var r, c, code, i, x, y, m = dot * 7, g, l, n, k;
		ctx.save();
		if (termV < 1 || termH < 1) {
			ctx.translate(W / 2, H / 2);
			ctx.scale(Math.max(0.0005, termH), Math.max(0.004, termV));
			ctx.translate(-W / 2, -H / 2);
		}
		g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.6);
		g.addColorStop(0, '#07101d');
		g.addColorStop(1, '#010306');
		ctx.fillStyle = termV < 0.2 ? cfg.color : g;
		ctx.fillRect(ox - m, oy - m, COLS * CW * dot + m * 2, ROWS * CH * dot + m * 2);
		ctx.globalAlpha = reduced ? 1 : 0.93 + Math.random() * 0.07;
		for (r = 0; r < ROWS; r++) {
			for (c = 0; c < COLS; c++) {
				code = buf[r][c];
				if (inv[r][c]) {
					ctx.fillStyle = cfg.color;
					ctx.fillRect(ox + c * CW * dot, oy + r * CH * dot, CW * dot, (CH - 1) * dot);
				}
				if (code > 32 && code < 127) {
					i = code - 32;
					x = ox + c * CW * dot - pad;
					y = oy + r * CH * dot - pad;
					ctx.drawImage(inv[r][c] ? atlasDark : atlas, (i % 16) * gw, Math.floor(i / 16) * gh, gw, gh, x, y, gw, gh);
				}
			}
		}
		if (gfx.length) {
			ctx.strokeStyle = cfg.color;
			ctx.shadowColor = cfg.color;
			ctx.shadowBlur = dot * 2;
			ctx.lineWidth = dot * 1.15;
			ctx.lineCap = 'square';
			ctx.lineJoin = 'miter';
			for (k = 0; k < gfx.length; k++) {
				l = gfx[k];
				n = Math.floor(l.n);
				if (n < 2) { continue; }
				ctx.beginPath();
				ctx.moveTo(ox + l.pts[0] * dot, oy + l.pts[1] * dot);
				for (i = 1; i < n; i++) { ctx.lineTo(ox + l.pts[i * 2] * dot, oy + l.pts[i * 2 + 1] * dot); }
				ctx.stroke();
			}
			ctx.shadowBlur = 0;
		}
		if (cursorOn && Math.floor(real / 260) % 2 === 0 && cy < ROWS) {
			ctx.fillStyle = cfg.color;
			ctx.shadowColor = cfg.color;
			ctx.shadowBlur = dot * 2.5;
			ctx.fillRect(ox + Math.min(cx, COLS - 1) * CW * dot, oy + cy * CH * dot, 5 * dot, 8 * dot);
			ctx.shadowBlur = 0;
		}
		ctx.restore();
	}

	// fit a lon/lat outline into a box of terminal dots, snapped to a coarse grid for a chunky look
	function fitOutline(line, bx, by, bw, bh) {
		var i, x0 = 999, x1 = -999, y0 = 999, y1 = -999, s, out = [], x, y, px = null, py = null, offx, offy;
		for (i = 0; i < line.length; i += 2) {
			x0 = Math.min(x0, line[i]); x1 = Math.max(x1, line[i]);
			y0 = Math.min(y0, line[i + 1]); y1 = Math.max(y1, line[i + 1]);
		}
		s = Math.min(bw / (x1 - x0), bh / ((y1 - y0) * 1.35));
		offx = bx + (bw - (x1 - x0) * s) / 2;
		offy = by + (bh - (y1 - y0) * 1.35 * s) / 2;
		for (i = 0; i < line.length; i += 2) {
			x = Math.round((offx + (line[i] - x0) * s) / 2) * 2;
			y = Math.round((offy + (y1 - line[i + 1]) * 1.35 * s) / 2) * 2;
			if (x !== px || y !== py) { out.push(x, y); px = x; py = y; }
		}
		return out;
	}

	function ringAround(lines, lon, lat) {
		var best = lines[0], i, j, l, x0, x1, y0, y1;
		for (i = 0; i < lines.length; i++) {
			l = lines[i]; x0 = y0 = 999; x1 = y1 = -999;
			for (j = 0; j < l.length; j += 2) {
				x0 = Math.min(x0, l[j]); x1 = Math.max(x1, l[j]); y0 = Math.min(y0, l[j + 1]); y1 = Math.max(y1, l[j + 1]);
			}
			if (lon > x0 && lon < x1 && lat > y0 && lat < y1 && l.length >= best.length) { best = l; }
		}
		return best;
	}

	/* ---------- big board ---------- */

	function glow(color, lw) {
		ctx.strokeStyle = color;
		ctx.globalAlpha *= 0.22;
		ctx.lineWidth = lw * 3.4;
		ctx.stroke();
		ctx.globalAlpha /= 0.22;
		ctx.lineWidth = lw;
		ctx.stroke();
	}

	// y is the top of a capital letter and size is its height; every character advances by size
	function strokeText(str, x, y, size, color, lw) {
		var u = size / 18, i, j, k, g, parts, s, px, py, qx, qy;
		ctx.beginPath();
		for (i = 0; i < str.length; i++) {
			g = HP1345[str.charCodeAt(i) - 32];
			if (!g) { continue; }
			parts = g.split(' ');
			for (j = 0; j < parts.length; j++) {
				s = parts[j];
				for (k = 0; k < s.length; k += 2) {
					px = x + (i * 18 + s.charCodeAt(k) - 48) * u;
					py = y + (66 - s.charCodeAt(k + 1)) * u;
					if (k === 0) { ctx.moveTo(px, py); }
					else { ctx.lineTo(px === qx && py === qy ? px + 0.01 : px, py); }
					qx = px; qy = py;
				}
			}
		}
		ctx.lineJoin = 'round';
		ctx.lineCap = 'round';
		glow(color, lw || Math.max(1, size / 13));
	}

	function textWidth(str, size) { return str.length * size; }

	function pad2(n, len) { var s = String(n); while (s.length < (len || 2)) { s = '0' + s; } return s; }

	function track(S, r, t0, from, lon, lat, dur) {
		var dx = lon - from[0], dy = (lat - from[1]) * 1.3, dist = Math.sqrt(dx * dx + dy * dy);
		var m = { t0: t0, dur: dur, ax: from[0], ay: from[1], bx: lon, by: lat,
			mx: (from[0] + lon) / 2 + (r() - 0.5) * 14, my: Math.max(from[1], lat) + Math.min(70, dist * 0.42),
			launched: false, hit: false, big: 1, quiet: false };
		S.m.push(m);
		return m;
	}

	// The opening attack: one set of inbound tracks, shown on every map, on a clock in real
	// seconds. Named bases go first, then the rest of the country, then both coasts.
	function buildAttack() {
		var S = { m: [] }, r = rng(1983), k, c, m;
		function inbound(lon, lat, at, big, quiet) {
			var dur = 9 + r() * 5;
			m = track(S, r, at - dur, SU_SITES[Math.floor(r() * SU_SITES.length)], lon, lat, dur);
			m.launched = true; m.big = big; m.quiet = quiet;
		}
		for (k = 0; k < STRIKES.length; k++) { c = STRIKES[k]; inbound(c[1], c[2], c[3], c[4], false); }
		for (k = 0; k < 12; k++) { c = US_CITIES[Math.floor(r() * US_CITIES.length)]; inbound(c[1], c[2], 15 + r() * 1.6, 1, true); }
		for (k = 0; k < 10; k++) { inbound(-77 + r() * 7, 38.5 + r() * 5.5, 16.6 + r() * 1.4, 1.3, true); }
		for (k = 0; k < 10; k++) { inbound(-84 + r() * 8, 26 + r() * 9.5, 18.1 + r() * 1.2, 1.3, true); }
		return S.m;
	}

	// Later, each map screen plays its own war game on a clock that runs 0 to 10, then starts
	// the next one. Every game is shorter than the last, so the wall ends up strobing.
	function newRound(S, tb) {
		var n = S.n, r = rng(n > 1 ? 7919 * (S.i + 1) + n * 131 : 1983), k, cnt, first = n % 2, side, c;
		function pick(a) { return a[Math.floor(r() * a.length)]; }
		S.m = [];
		S.t0 = tb;
		if (n === 1) {
			// the first replay is the same game on every screen
			S.dur = 7;
			S.name = STRATS[0];
			stratN = 1;
		} else {
			S.dur = Math.max(reduced ? 2.4 : 0.42, 8.5 * Math.pow(0.7, n) * (0.85 + r() * 0.3));
			S.name = STRATS[stratN++ % STRATS.length];
		}
		cnt = 22 + Math.min(n, 6) * 4;
		for (k = 0; k < cnt; k++) {
			side = k % 2 ? 1 - first : first;
			c = side ? pick(SU_CITIES) : pick(r() < 0.75 ? US_CITIES : EU_CITIES);
			track(S, r, side === first ? 0.3 + r() * 2.4 : 1.6 + r() * 3, pick(side ? US_SITES : SU_SITES), c[1], c[2], 1.6 + r());
		}
		S.boost = reduced ? 1 : 1 + Math.min(n - 1, 9) * 0.9;
		S.entry = n > 1 || S.i === 1 ? { name: S.name, done: false } : null;
		if (S.entry) { strat.push(S.entry); }
		S.n++;
	}

	function setPhase(name) { phase = name; phT = now; }

	function initBoard() {
		var i, m = buildAttack();
		sims = []; strat = []; stratN = 0; fin = null; focus = 0; blank = false;
		cleared = false; lockN = 0; lockedN = 0; tttKey = -1;
		lastLaunchSnd = lastHitSnd = -9;
		boardT0 = now;
		view = 'board';
		setPhase('attack');
		for (i = 0; i < 4; i++) { sims.push({ i: i, n: 1, m: m, boost: 1.6, name: '', t0: 0, dur: 10 }); }
	}

	// the attack was never there: the maps go back to normal
	function clearAttack() {
		cleared = true;
		for (var i = 0; i < sims.length; i++) { sims[i].m = []; }
	}

	function startWar() {
		var tb = (now - boardT0) / 1000, i;
		strat = [];
		setPhase('war');
		for (i = 0; i < sims.length; i++) { sims[i].n = 1; newRound(sims[i], tb); }
	}

	// where screen i is in its run of tic-tac-toe games, te seconds into the search
	function tttState(i, te) {
		var t = Math.max(0, te - i * 0.23), k = 0, floor = reduced ? 0.22 : 0.035, iv;
		for (;;) {
			iv = Math.max(floor, 0.3 * Math.pow(0.62, k));
			if (t < iv * 12) { break; }
			t -= iv * 12;
			k++;
		}
		return { k: k, moves: Math.min(9, Math.floor(t / iv) + 1), over: t >= iv * 9.5 };
	}

	function tttCell(i, k, n) {
		var c = TTT_BASE[k % 2][n], q;
		for (q = (k + i) % 4; q > 0; q--) { c = TTT_ROT[c]; }
		return ((k >> 1) + i) & 1 ? TTT_FLIP[c] : c;
	}

	function scramble(te) {
		var r = rng(Math.floor(te * 1000 / (reduced ? 260 : 70)) * 977 + 5), out = '', j, c;
		for (j = 0; j < CODE.length; j++) {
			c = CODE.charAt(j);
			if (te < LOCK[j] * HUNT) { c = c <= '9' ? String(Math.floor(r() * 10)) : String.fromCharCode(65 + Math.floor(r() * 26)); }
			out += c;
		}
		return out;
	}

	function updateSim(tb) {
		var te = (now - phT) / 1000, i, j, S, m, st, k;
		if (phase === 'ttt') {
			for (k = 0, j = 0; j < LOCK.length; j++) { if (te >= LOCK[j] * HUNT) { k++; } }
			if (k > lockedN) { lockedN = k; tone(1500, 0.08, 0.05, 'square'); }
			S = tttState(0, te);
			k = S.k * 10 + S.moves;
			if (k !== tttKey && tb - lastLaunchSnd > 0.07) { tttKey = k; lastLaunchSnd = tb; sndBlip(); }
			return;
		}
		for (i = 0; i < sims.length; i++) {
			S = sims[i];
			if (phase === 'war' && tb >= S.t0 + S.dur) { newRound(S, tb); }
			st = phase === 'war' ? (tb - S.t0) / S.dur * 10 : tb;
			if (phase === 'war' && st >= 8.6 && S.entry) { S.entry.done = true; }
			for (j = 0; j < S.m.length; j++) {
				m = S.m[j];
				if (!m.launched && st >= m.t0) {
					m.launched = true;
					if (tb - lastLaunchSnd > 0.13) { lastLaunchSnd = tb; sndLaunch(); }
				}
				if (!m.hit && st >= m.t0 + m.dur) {
					m.hit = true;
					if (!m.quiet && tb - lastHitSnd > 0.4) { lastHitSnd = tb; sndThump(); }
				}
			}
		}
	}

	function wallLayout() {
		var cols = W >= H ? 3 : 2, rows = 6 / cols, gap = Math.max(6, Math.min(W, H) * 0.014), out = [], i, cw, ch;
		cw = (W - gap * (cols + 1)) / cols;
		ch = (H - gap * (rows + 1)) / rows;
		for (i = 0; i < 6; i++) {
			out[i] = { x: gap + (i % cols) * (cw + gap), y: gap + Math.floor(i / cols) * (ch + gap), w: cw, h: ch };
		}
		out.full = { x: gap, y: gap, w: W - gap * 2, h: H - gap * 2 };
		return out;
	}

	function drawMap(R, v, S, st, lw) {
		var sx = R.w / v.span, sy = sx * 1.3, cxp = R.x + R.w / 2, cyp = R.y + R.h / 2, i, j, l, m, p, k, a, q, x, y, rr, age, zoom;
		function X(lon) { return cxp + (lon - v.clon) * sx; }
		function Y(lat) { return cyp - (lat - v.clat) * sy; }
		function layer(lines, color) {
			ctx.beginPath();
			for (i = 0; i < lines.length; i++) {
				l = lines[i];
				ctx.moveTo(X(l[0]), Y(l[1]));
				for (j = 2; j < l.length; j += 2) { ctx.lineTo(X(l[j]), Y(l[j + 1])); }
			}
			ctx.lineJoin = 'round';
			glow(color, lw);
		}
		function dots(list, color) {
			ctx.fillStyle = color;
			for (i = 0; i < list.length; i++) { ctx.fillRect(X(list[i][1]) - lw, Y(list[i][2]) - lw, lw * 2, lw * 2); }
		}
		layer(world, '#35d6a4');
		layer(usLines, '#4aa6ff');
		layer(suLines, '#ff5a3c');
		dots(US_CITIES, '#cfe8ff'); dots(SU_CITIES, '#ffd9cf'); dots(EU_CITIES, '#d6ffe9');
		zoom = v.span < 200 ? 1.7 : 1;
		ctx.globalCompositeOperation = 'lighter';
		// detonations
		for (i = 0; i < S.m.length; i++) {
			m = S.m[i];
			age = st - m.t0 - m.dur;
			if (age <= 0) { continue; }
			rr = lw * 5 * zoom * S.boost * m.big * (1 - Math.exp(-age * 2.2)) * (1 + age * 0.12);
			x = X(m.bx); y = Y(m.by);
			if (x < R.x - rr * 2 || x > R.x + R.w + rr * 2 || y < R.y - rr * 2 || y > R.y + R.h + rr * 2) { continue; }
			ctx.fillStyle = 'rgba(225,235,255,0.15)';
			ctx.beginPath(); ctx.arc(x, y, rr * 1.9, 0, 6.2832); ctx.fill();
			ctx.fillStyle = 'rgba(248,250,255,0.9)';
			ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.2832); ctx.fill();
		}
		// missiles
		ctx.lineCap = 'butt';
		ctx.setLineDash([lw * 3.2, lw * 2.4]);
		for (i = 0; i < S.m.length; i++) {
			m = S.m[i];
			if (st < m.t0) { continue; }
			p = (st - m.t0) / m.dur;
			a = p <= 1 ? 1 : 1 - (st - m.t0 - m.dur) / 1.5;
			if (a <= 0) { continue; }
			p = Math.min(1, p);
			ctx.beginPath();
			for (k = 0; k <= 26; k++) {
				q = p * k / 26;
				x = X((1 - q) * (1 - q) * m.ax + 2 * q * (1 - q) * m.mx + q * q * m.bx);
				y = Y((1 - q) * (1 - q) * m.ay + 2 * q * (1 - q) * m.my + q * q * m.by);
				if (k === 0) { ctx.moveTo(x, y); } else { ctx.lineTo(x, y); }
			}
			ctx.strokeStyle = 'rgba(190,215,255,' + (a * 0.85).toFixed(3) + ')';
			ctx.lineWidth = lw * 1.25;
			ctx.stroke();
			if (p < 1) {
				ctx.fillStyle = '#ffffff';
				ctx.beginPath(); ctx.arc(x, y, lw * 1.9, 0, 6.2832); ctx.fill();
			}
		}
		ctx.setLineDash([]);
		ctx.globalCompositeOperation = 'source-over';
		// the bases named in the attack, on the screens that are zoomed in enough to label them
		if (phase === 'attack' && !cleared && v.span <= 130) {
			q = Math.min(R.h * 0.045, R.w / 34);
			for (i = 0; i < STRIKES.length; i++) {
				l = STRIKES[i];
				x = X(l[1]); y = Y(l[2]);
				if (!l[0] || st < l[3] - 6 || x < R.x || x > R.x + R.w || y < R.y || y > R.y + R.h) { continue; }
				ctx.strokeStyle = '#ffffff';
				ctx.lineWidth = lw;
				ctx.strokeRect(x - q * 0.5, y - q * 0.5, q, q);
				k = textWidth(l[0], q);
				j = x + q + k > R.x + R.w;
				strokeText(l[0], j || (l[5] && x - q - k > R.x) ? x - q - k : x + q, y - q * (j ? 2.1 : 0.5), q, '#ffffff');
			}
		}
	}

	function drawTTT(R, i, te, lw) {
		var g = Math.min(R.w, R.h) * 0.6, x0 = R.x + (R.w - g) / 2, y0 = R.y + (R.h - g) / 2 - R.h * 0.04, c = g / 3;
		var st = tttState(i, te), h = c * 0.28, n, cell, x, y, s;
		ctx.beginPath();
		for (n = 1; n < 3; n++) {
			ctx.moveTo(x0 + c * n, y0); ctx.lineTo(x0 + c * n, y0 + g);
			ctx.moveTo(x0, y0 + c * n); ctx.lineTo(x0 + g, y0 + c * n);
		}
		for (n = 0; n < st.moves; n++) {
			cell = tttCell(i, st.k, n);
			x = x0 + (cell % 3 + 0.5) * c;
			y = y0 + (Math.floor(cell / 3) + 0.5) * c;
			if (n % 2) { ctx.moveTo(x + h, y); ctx.arc(x, y, h, 0, 6.2832); }
			else {
				ctx.moveTo(x - h, y - h); ctx.lineTo(x + h, y + h);
				ctx.moveTo(x + h, y - h); ctx.lineTo(x - h, y + h);
			}
		}
		ctx.lineCap = 'round';
		glow('#e8f0ff', lw * 2.4);
		s = Math.min(R.h * 0.075, R.w / 24);
		strokeText(st.over ? 'STALEMATE' : 'TIC-TAC-TOE', R.x + s * 0.8, R.y + R.h - s * 1.9, s, '#dbeaff');
	}

	function drawLock(R) {
		var lines = ['CHANGES LOCKED OUT', '** IMPROPER REQUEST **', '** ACCESS DENIED **'], s = Math.min(R.w / 26, R.h / 9), i;
		for (i = 0; i < lockN; i++) {
			strokeText(lines[i], R.x + (R.w - textWidth(lines[i], s)) / 2, R.y + R.h / 2 + (i - 1) * s * 2.3 - s / 2, s, '#8dffc8');
		}
	}

	// lower center: alert level and time to impact, then the hunt for the launch code, then the
	// code itself, steady and later blinking
	function drawCode(R, tb) {
		var te = (now - phT) / 1000, txt = CODE, on = true, sub = '', s, c;
		if (blank) { on = Math.floor((now - blankT) / 300) % 2 === 0; }
		else if (phase === 'attack' || phase === 'lock') {
			txt = 'DEFCON 1';
			c = IMPACT_AT - tb;
			if (!cleared && c <= 10) { sub = c > 0 ? 'IMPACT 00:' + pad2(Math.ceil(c)) : Math.floor(tb / 0.3) % 2 ? 'IMPACT' : ' '; }
		}
		else if (phase === 'ttt') { txt = scramble(te); }
		else if (te > 11) { on = Math.floor(te * 1000 / 300) % 2 === 0; }
		s = Math.min(R.w * 0.84 / txt.length, R.h * 0.3);
		if (on) { strokeText(txt, R.x + (R.w - textWidth(txt, s)) / 2, R.y + (R.h - s) / 2 - (sub ? s * 0.5 : 0), s, '#dbeaff'); }
		if (sub) { strokeText(sub, R.x + (R.w - textWidth(sub, s * 0.55)) / 2, R.y + R.h / 2 + s * 0.75, s * 0.55, '#dbeaff'); }
	}

	// lower right: what was hit, then the tic-tac-toe score, then every war game and who won it
	function drawList(R, tb) {
		var s = Math.min(R.w / 31, R.h / 11), x = R.x + s * 1.2, y = R.y + s * 1.3, right = R.x + R.w - s * 1.4, i, n, rows = [], t;
		var fit = Math.max(1, Math.floor((R.h - s * 4.6) / (s * 1.55))), first;
		function line(a, b) {
			strokeText(a, x, y, s, '#dbeaff');
			if (b) { strokeText(b, right - textWidth(b, s), y, s, '#dbeaff'); }
			y += s * 1.55;
		}
		if (phase === 'ttt') {
			for (n = 0, i = 0; i < 4; i++) { n += tttState(i, (now - phT) / 1000).k; }
			line('TIC-TAC-TOE', '');
			y += s * 0.5;
			line('GAMES PLAYED', String(n));
			line('X WINS', '0');
			line('O WINS', '0');
			line('STALEMATE', String(n));
			return;
		}
		if (phase === 'war') {
			line('STRATEGY:', 'WINNER:');
			for (i = 0; i < strat.length; i++) { rows.push([strat[i].name, strat[i].done ? 'NONE' : '']); }
		} else {
			line('TARGET:', 'STATUS:');
			for (i = 0; i < TARGETS.length; i++) {
				t = TARGETS[i];
				rows.push([t[0], tb < t[1] ? '' : cleared ? 'NO IMPACT' : 'IMPACT']);
			}
		}
		y += s * 0.5;
		first = Math.floor(Math.max(0, rows.length - 1) / fit) * fit;
		for (i = first; i < rows.length; i++) { line(rows[i][0], rows[i][1]); }
	}

	function drawFin(R) {
		var s = Math.min(R.w / 36, R.h / 15), lines = fin.split('\n'), i;
		for (i = 0; i < lines.length; i++) {
			if (lines[i]) { strokeText(lines[i], R.x + s * 2, R.y + s * 1.8 + i * s * 1.6, s, '#dbeaff'); }
		}
	}

	function vput(ch) { fin += ch; }

	function drawScreen(i, R, tb, alpha) {
		var v = VIEWS[i], p = (tb - 0.2 - i * 0.3) / 0.45, lw = Math.max(1, Math.min(R.w, R.h * 1.7) / 430), S = sims[i], st, s, txt;
		ctx.save();
		ctx.globalAlpha = alpha;
		ctx.fillStyle = '#02050b';
		ctx.fillRect(R.x, R.y, R.w, R.h);
		ctx.beginPath();
		ctx.rect(R.x, R.y, R.w, R.h);
		if (blank) { glow('#f2f7ff', lw * 2.6); }
		else {
			ctx.strokeStyle = p > 0 ? 'rgba(210,225,240,0.75)' : 'rgba(120,130,140,0.3)';
			ctx.lineWidth = Math.max(1, lw * 1.2);
			ctx.stroke();
		}
		if (p > 0) {
			if (p < 1 && !reduced) { ctx.globalAlpha = alpha * p * (0.55 + Math.random() * 0.45); }
			ctx.beginPath();
			ctx.rect(R.x + 1, R.y + 1, R.w - 2, R.h - 2);
			ctx.clip();
			if (v.kind === 'code') { drawCode(R, tb); }
			else if (blank) { if (i === 1 && fin !== null) { drawFin(R); } }
			else if (v.kind === 'list') { drawList(R, tb); }
			else if (phase === 'ttt') { drawTTT(R, i, (now - phT) / 1000, lw); }
			else if (phase === 'lock' && i === 1) { drawLock(R); }
			else if (S) {
				st = phase === 'war' ? (tb - S.t0) / S.dur * 10 : tb;
				drawMap(R, v, S, st, lw);
				if (phase === 'war') {
					s = Math.min(R.h * 0.075, R.w / 24);
					txt = st < 8.6 ? S.name : S.dur < 1.6 || Math.floor((st - 8.6) / 0.35) % 2 === 0 ? 'WINNER: NONE' : '';
					strokeText(txt, R.x + s * 0.8, R.y + R.h - s * 1.9, s, '#dbeaff');
				}
			}
		}
		ctx.restore();
	}

	function drawBoard() {
		var tb = (now - boardT0) / 1000, L = wallLayout(), i, R, a = L.full, f = focus;
		if (!blank) { updateSim(tb); }
		for (i = 0; i < 6; i++) {
			if (f >= 0.99 || (i === 1 && f > 0)) { continue; }
			drawScreen(i, L[i], tb, 1 - f);
		}
		if (f > 0) {
			R = L[1];
			drawScreen(1, { x: R.x + (a.x - R.x) * f, y: R.y + (a.y - R.y) * f, w: R.w + (a.w - R.w) * f, h: R.h + (a.h - R.h) * f }, tb, 1);
		}
	}

	function draw() {
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.globalAlpha = 1;
		ctx.fillStyle = '#000';
		ctx.fillRect(0, 0, W, H);
		if (view === 'term') { drawTerm(); } else { drawBoard(); }
	}

	/* ---------- scenes ---------- */

	async function sceneDial() {
		var number = '311 555 0142', i, c, secs;
		cls();
		typeOut('AUTO-DIAL READY   300 BAUD\n\n', 60);
		await wait(900);
		await typeOut('DIALING  ', 40);
		for (i = 0; i < number.length; i++) {
			c = number.charAt(i);
			tput(c);
			if (c !== ' ') { sndDtmf(c); await wait(170); } else { await wait(90); }
		}
		await wait(500);
		tput('\n'); tput('\n');
		secs = sndHandshake();
		await typeOut('RINGING', 40);
		await wait(1725);
		tput('\n');
		await typeOut('ANSWER TONE', 40);
		await wait((secs - 2.3) * 1000);
		tput('\n'); tput('\n');
		await typeOut('CARRIER DETECTED - ON LINE', 60);
		await wait(900);
	}

	async function burst(ms) {
		var end = now + ms, words = ['PRT. STAT.', 'CRT. DEF.', 'SUBSYS LINK NOMINAL', 'PORT MATRIX OPEN', 'ALT NET READY',
			'AUTH CHAIN VERIFIED', 'SYSCOMP STATUS: ALL PORTS ACTIVE', 'CPU AUTH RY-345-AX8', 'REF TAPCON: 43.45342.349',
			'FUNCT TABLE LOADED', 'NODE 7 HANDSHAKE', 'XMIT BUFFER CLEAR', 'TRUNK 04 SEIZED'], A = 'ABCDEFGHJKLMNPRSTVWXZ', r, c, k, s, i;
		function tok() {
			return A.charAt(Math.floor(Math.random() * A.length)) + A.charAt(Math.floor(Math.random() * A.length)) +
				pad2(Math.floor(Math.random() * 100));
		}
		cursorOn = false;
		while (now < end) {
			k = Math.random();
			r = Math.floor(Math.random() * ROWS);
			c = Math.floor(Math.random() * 30);
			if (k < 0.12) { cls(); }
			else if (k < 0.4) { s = ''; for (i = 0; i < 9; i++) { s += tok() + '  '; } at(r, 2, s); }
			else if (k < 0.62) { at(r, c, words[Math.floor(Math.random() * words.length)]); }
			else if (k < 0.78) { s = ''; for (i = 0; i < 8 + Math.random() * 30; i++) { s += Math.random() < 0.3 ? '=' : ' '; } at(r, c, s, true); }
			else if (k < 0.9) { s = ''; for (i = 0; i < 44; i++) { s += '-'; } at(r, c, s); }
			else { at(r, c, pad2(Math.floor(Math.random() * 100)) + '/' + Math.floor(10000 + Math.random() * 89999) + '.' +
				pad2(Math.floor(Math.random() * 100)) + '/' + Math.floor(1000 + Math.random() * 8999)); }
			tone(500 + Math.random() * 1800, 0.03, 0.03, 'square');
			await wait(reduced ? 240 : 85);
		}
		cursorOn = true;
	}

	async function sceneLogon() {
		var i;
		cls();
		await typeOut('LOGON:  ', 40);
		await typeUser('Help Games');
		tput('\n'); tput('\n');
		await wait(500);
		await typeOut('\'GAMES\' REFERS TO MODELS, SIMULATIONS AND GAMES\nWHICH HAVE TACTICAL AND STRATEGIC APPLICATIONS.\n\n', 45);
		await typeUser('List Games');
		tput('\n'); tput('\n');
		await wait(500);
		for (i = 0; i < GAMES.length; i++) {
			if (i === GAMES.length - 1) { await wait(900); }
			await typeOut(GAMES[i] + '\n', 55);
			await wait(110);
		}
		await wait(2200);
		cls();
		await typeOut('LOGON:  ', 40);
		await typeUser('Joshua');
		tput('\n');
		await wait(900);
		await burst(3300);
		cls();
		await wait(700);
		await caption('Wow! We\'ve got something.', 'wow');
		await wait(1200);
	}

	async function sceneChat() {
		var i, l;
		cls();
		await wait(800);
		for (i = 0; i < CHAT.length; i++) {
			l = CHAT[i];
			if (l[0] === 'cap') { await caption(l[1], l[2]); continue; }
			if (l[0] === 'u') { await typeUser(l[1], tput, l[2]); tput('\n'); tput('\n'); tput('\n'); await wait(600); continue; }
			await computer(l[1], l[2], l[3]);
			tput('\n'); tput('\n');
			await wait(500);
		}
		await wait(900);
	}

	async function sceneSides() {
		var a, b, i, row, v, pick = '2.   SOVIET UNION';
		cls();
		cursorOn = false;
		a = { pts: fitOutline(ringAround(usLines, -100, 40), 24, 4, 120, 72), n: 0 };
		b = { pts: fitOutline(ringAround(suLines, 60, 55), 176, 4, 160, 72), n: 0 };
		gfx = [a, b];
		for (i = 0; i <= 40; i++) {
			a.n = a.pts.length / 2 * i / 40;
			b.n = b.pts.length / 2 * i / 40;
			sndBlip();
			await wait(85);
		}
		a.n = a.pts.length / 2; b.n = b.pts.length / 2;
		cursorOn = true;
		moveTo(9, 8); await typeOut('UNITED STATES', 35);
		moveTo(9, 37); await typeOut('SOVIET UNION', 35);
		moveTo(11, 3); await typeOut('WHICH SIDE DO YOU WANT?', 35);
		moveTo(13, 5); await typeOut('1.   UNITED STATES', 35);
		moveTo(14, 5); await typeOut('2.   SOVIET UNION', 35);
		moveTo(16, 3); await typeOut('PLEASE CHOOSE ONE:  ', 35);
		await wait(900);
		await typeUser('2');
		await wait(300);
		// the chosen line blinks twice, with a beep each time
		for (i = 0; i < 2; i++) {
			at(14, 5, '                 ');
			await wait(170);
			at(14, 5, pick);
			tone(1000, 0.13, 0.07, 'square');
			await wait(300);
		}
		await wait(500);
		cls();
		row = 'AWAITING FIRST STRIKE COMMAND';
		moveTo(1, 3); await typeOut(row, 35);
		gfx = [{ pts: [3 * CW, 2 * CH, (3 + row.length) * CW, 2 * CH], n: 2 }];
		await wait(300);
		// the voice only reads the short form of this prompt
		await ready('targets');
		v = speak('targets', 'Please list primary targets.', false);
		moveTo(5, 3); await typeOut('PLEASE LIST PRIMARY TARGETS BY', 30);
		moveTo(6, 3); await typeOut('CITY AND/OR COUNTY NAME:', 30);
		await v.done;
		moveTo(8, 3); await typeUser('Las Vegas');
		moveTo(9, 3); await typeUser('Seattle');
		moveTo(11, 3);
		await wait(1400);
	}

	async function crtOff() {
		hiss(0.25, 3000, 0.12, 0.8);
		await anim(function (v) { termV = v; }, 1, 0.004, 200);
		await anim(function (v) { termH = v; }, 1, 0, 160);
	}

	async function crtOn() {
		view = 'term';
		await anim(function (v) { termH = v; }, 0, 1, 160);
		await anim(function (v) { termV = v; }, 0.004, 1, 200);
		termV = termH = 1;
	}

	function until(tb) { return wait(Math.max(0, boardT0 + tb * 1000 - now)); }

	function say(id, text) { if (cfg.speakCaptions) { speak(id, text, true); } }

	async function sceneBoard() {
		var i;
		await crtOff();
		await wait(500);
		initBoard();
		humStart();
		// 1. the attack: tracks inbound, a countdown, the first bases go, then both coasts
		for (i = 10; i >= 1; i--) {
			await until(IMPACT_AT - i);
			say('n' + i, String(i));
		}
		await until(IMPACT_AT);
		say('impact', 'Impact.');
		await until(20);
		// ... and then the radio answers
		await caption('This is Crystal Palace. Are you still on? Anyone there?', 'crystal');
		await wait(1600);
		await caption('That\'s affirmative, sir.', 'affirm', 1300);
		await caption('Yeah! We\'re still here!', 'yeah', 1300);
		await caption('No impact. We\'re alive and well.', 'noimpact', 1700);
		clearAttack();
		await caption('All right!', 'cheer', 2400);
		await caption('Recall the bombers! Stand down the missiles!', 'recall', 1900);
		// 2. the machine will not be called off
		setPhase('lock');
		for (i = 0; i < 3; i++) { tone(1320, 0.07, 0.04, 'square'); await wait(260); }
		for (i = 1; i <= 3; i++) { lockN = i; tone(520, 0.12, 0.05, 'square'); await wait(650); }
		await wait(2300);
		// 3. it hunts for the launch code, and learns tic-tac-toe while it waits
		setPhase('ttt');
		await wait(HUNT * 1000);
		for (i = 0; i < 3; i++) { tone(1760, 0.09, 0.05, 'square'); await wait(230); }
		await wait(700);
		// 4. back to the war: one replay, then faster and faster until every screen is strobing
		startWar();
		await wait(reduced ? 23000 : 25000);
		blank = true;
		blankT = now;
		humStop();
		// everything dark except the frames and the blinking code
		for (i = 0; i < 9; i++) { tone(1320, 0.06, 0.035, 'square'); await wait(600); }
	}

	async function sceneFinale() {
		if (view !== 'board' || !blank) {
			initBoard();
			boardT0 = now - 60000;
			clearAttack();
			setPhase('war');
			blank = true;
			blankT = now;
			await wait(1500);
		}
		fin = '';
		await anim(function (v) { focus = v * v * (3 - 2 * v); }, 0, 1, 1500);
		await wait(800);
		await computer('GREETINGS PROFESSOR FALKEN', 'greet', 'Greetings, Professor Falken.', vput);
		vput('\n'); vput('\n');
		await typeUser('HELLO', vput);
		vput('\n'); vput('\n');
		await wait(900);
		await computer('A STRANGE GAME.\nTHE ONLY WINNING MOVE IS\nNOT TO PLAY.', 'strange', 'A strange game. The only winning move is not to play.', vput);
		vput('\n'); vput('\n');
		await wait(1200);
		await computer('HOW ABOUT A NICE GAME OF CHESS?', 'nice', 'How about a nice game of chess?', vput);
		await wait(3500);
	}

	var SCENES = [['dial', sceneDial], ['logon', sceneLogon], ['chat', sceneChat], ['sides', sceneSides],
		['board', sceneBoard], ['finale', sceneFinale]];

	async function run() {
		var i, first = 0;
		for (i = 0; i < SCENES.length; i++) { if (SCENES[i][0] === cfg.scene) { first = i; } }
		cls();
		if (state === 'gate') {
			at(2, 3, 'TERMINAL READY');
			at(5, 3, 'PRESS ANY KEY OR CLICK TO DIAL');
			at(8, 3, 'ESC TO SKIP');
			moveTo(5, 34);
			await new Promise(function (res) { gateOpen = res; });
			hintEl.style.opacity = '0.5';
		}
		for (i = first; i < SCENES.length; i++) { await SCENES[i][1](); }
		stop();
	}

	/* ---------- lifecycle ---------- */

	function onKey(e) {
		if (!live || e.ctrlKey || e.metaKey || e.altKey) { return; }
		if (/^(Shift|Control|Alt|Meta|CapsLock|Tab|F\d+)$/.test(e.key)) { return; }
		e.preventDefault();
		e.stopPropagation();
		if (e.key === 'Escape') { stop(); return; }
		if (e.repeat) { return; }
		gesture();
	}

	function onPointer(e) {
		if (!live || (e.target && e.target.closest && e.target.closest('.wopr-panel'))) { return; }
		gesture();
	}

	function gesture() {
		if (state === 'gate') { state = 'run'; unlock(); if (gateOpen) { gateOpen(); gateOpen = null; } }
		else if (state === 'run') { unlocked = true; pause(); }
		else if (state === 'paused') { resume(); }
	}

	function pause() {
		if (state !== 'run') { return; }
		state = 'paused';
		panel.hidden = false;
		btnGo.focus();
		if (ac && ac.state === 'running') { ac.suspend(); }
		if (window.speechSynthesis) { window.speechSynthesis.pause(); }
	}

	function resume() {
		if (state !== 'paused') { return; }
		state = 'run';
		panel.hidden = true;
		unlock();
		if (window.speechSynthesis) { window.speechSynthesis.resume(); }
	}

	function stop() {
		var w, el = root;
		if (!live) { return; }
		live = false;
		state = 'idle';
		cancelAnimationFrame(raf);
		w = waiters; waiters = []; tweens = [];
		w.forEach(function (x) { x.rej(ABORT); });
		if (window.speechSynthesis) { window.speechSynthesis.cancel(); }
		if (master) { master.disconnect(); master = null; }
		hum = null;
		if (ac && ac.state === 'running') { ac.suspend(); }
		window.removeEventListener('keydown', onKey, true);
		window.removeEventListener('resize', layout);
		document.documentElement.style.overflow = savedOverflow;
		el.style.opacity = '0';
		el.style.pointerEvents = 'none';
		setTimeout(function () { if (el.parentNode) { el.parentNode.removeChild(el); } }, 700);
		document.dispatchEvent(new CustomEvent('wopr:done'));
	}

	function play(over) {
		var style, btnExit, title;
		if (live) { return; }
		cfg = readConfig(over);
		live = true;
		gen++;
		loadClips();
		now = real = lastTs = 0;
		waiters = []; tweens = [];
		view = 'term'; termV = termH = 1; cursorOn = true; unlocked = false;
		reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
		state = cfg.start === 'auto' ? 'run' : 'gate';
		if (!world) {
			world = MAP.world.map(decode); usLines = MAP.us.map(decode); suLines = MAP.ussr.map(decode);
		}

		root = document.createElement('div');
		root.className = 'wopr-root';
		root.setAttribute('role', 'region');
		root.setAttribute('aria-label', 'Animated intro. Press Escape to skip.');
		style = document.createElement('style');
		style.textContent =
			'.wopr-root{position:fixed;inset:0;z-index:2147483000;background:#000;transition:opacity .6s;cursor:default;' +
			'font-family:Consolas,Menlo,"Courier New",monospace}' +
			'.wopr-root canvas{position:absolute;inset:0;width:100%;height:100%;display:block}' +
			'.wopr-cap{position:absolute;left:8%;right:8%;bottom:7%;text-align:center;color:#f6ecc9;opacity:0;' +
			'transition:opacity .3s;font:italic 600 clamp(17px,2.4vw,32px) Georgia,"Times New Roman",serif;' +
			'text-shadow:0 0 6px #000,0 2px 3px #000;pointer-events:none}' +
			'.wopr-hint{position:absolute;top:10px;right:14px;color:#8fdcff;opacity:0;font-size:11px;letter-spacing:.12em;' +
			'transition:opacity .5s;pointer-events:none}' +
			'.wopr-panel{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);min-width:min(86vw,360px);' +
			'box-sizing:border-box;padding:22px 26px;background:#02070e;border:2px solid #8fdcff;color:#8fdcff;' +
			'text-align:center;letter-spacing:.14em;box-shadow:0 0 24px rgba(143,220,255,.35)}' +
			'.wopr-panel[hidden]{display:none}' +
			'.wopr-panel h2{margin:0 0 6px;font-size:18px;font-weight:400}' +
			'.wopr-panel p{margin:0 0 18px;font-size:11px;opacity:.75}' +
			'.wopr-panel button{font:inherit;font-size:14px;letter-spacing:.14em;color:#8fdcff;background:transparent;' +
			'border:1px solid #8fdcff;padding:9px 16px;margin:0 6px;cursor:pointer}' +
			'.wopr-panel button:hover,.wopr-panel button:focus{background:#8fdcff;color:#02070e;outline:none}';
		canvas = document.createElement('canvas');
		canvas.setAttribute('aria-hidden', 'true');
		ctx = canvas.getContext('2d');
		capEl = document.createElement('div');
		capEl.className = 'wopr-cap';
		capEl.setAttribute('aria-live', 'polite');
		hintEl = document.createElement('div');
		hintEl.className = 'wopr-hint';
		hintEl.textContent = 'ANY KEY: PAUSE   ESC: EXIT';
		panel = document.createElement('div');
		panel.className = 'wopr-panel';
		panel.setAttribute('role', 'dialog');
		panel.setAttribute('aria-label', 'Paused');
		panel.hidden = true;
		title = document.createElement('h2');
		title.textContent = '** PAUSED **';
		btnGo = document.createElement('button');
		btnGo.type = 'button';
		btnGo.textContent = 'CONTINUE';
		btnGo.addEventListener('click', resume);
		btnExit = document.createElement('button');
		btnExit.type = 'button';
		btnExit.textContent = 'EXIT (ESC)';
		btnExit.addEventListener('click', stop);
		panel.appendChild(title);
		panel.appendChild(document.createElement('p')).textContent = 'ANY KEY CONTINUES';
		panel.appendChild(btnGo);
		panel.appendChild(btnExit);
		root.appendChild(style);
		root.appendChild(canvas);
		root.appendChild(capEl);
		root.appendChild(hintEl);
		root.appendChild(panel);
		(document.body || document.documentElement).appendChild(root);
		// click, not pointerdown: a touch pointerdown does not let iOS start audio
		root.addEventListener('click', onPointer);
		window.addEventListener('keydown', onKey, true);
		window.addEventListener('resize', layout);
		savedOverflow = document.documentElement.style.overflow;
		document.documentElement.style.overflow = 'hidden';
		if (state === 'run') { hintEl.style.opacity = '0.5'; }

		cls();
		layout();
		raf = requestAnimationFrame(frame);
		run().catch(function (err) { if (err !== ABORT) { stop(); throw err; } });
	}

	function decode(f) {
		var x = f[0], y = f[1], o = [x / 10, y / 10], i;
		for (i = 2; i < f.length; i += 2) { x += f[i]; y += f[i + 1]; o.push(x / 10, y / 10); }
		return o;
	}

	window.WOPR = { play: play, stop: stop };

	(function boot() {
		var c = readConfig(), seen = false;
		if (scriptTag && scriptTag.dataset.autoplay === 'false') { return; }
		if (window.WOPR_OPTIONS && window.WOPR_OPTIONS.autoplay === false) { return; }
		if (c.once === 'session') {
			try { seen = sessionStorage.getItem('wopr-played') === '1'; sessionStorage.setItem('wopr-played', '1'); } catch (err) { /* storage blocked */ }
			if (seen) { return; }
		}
		play();
	}());
}());
