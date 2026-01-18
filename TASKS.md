
- [ ] I hit space on a track and got the weird view in ./screenshot.png, don't do that.
  The track that's being stretched in large letters isn't the one playing, so I'm not
  sure why it's doing that.

- [ ] the Now Playing pane cuts off the top and bottom of the album art. Make sure to
  scale the image so that all image contents fit and we're not hiding any part of the
  album art.

- [ ] playlist should show total time in its title bar, next to number of tracks, same
  thing in the playlist list sidebar view on the left

- [ ] the whole pane title bar should be draggable, not just the pane title

- [ ] the function icons in the Dev pane should be made bigger

- [ ] subdirectories should not be shown in the collections lefthand sidebar list

- [ ] Queue pane is still rendering all TrackRows in full mode. it should respect the
  setting

- [ ] panes should be draggable by their whole title bars, not just their names, also
  move the "x" in the pane title bar to its own square at the furthest most right;
  right now it hovers over the contents and is too small.

- [ ] if the queue list is empty and a track is dragged into it, add the track to the
  queue and start playing it

- [ ] all track/file lines within a pane should be draggable. No track/file line should have the "grab for drag" icon in it.

- [ ] file explorer panes should support a true tree-style view, with folders being
  able to be either clicked into (current behavior) or simply expanded.

- [ ] when no track is loaded, don't display waveform bars. Just have an empty space.

- [ ] I'm still getting duplicate "Files" and "Music" panes - please fix that. I don't
  think there's any difference between those two.

- [ ] In file browsing panes, allow the user to select a different collection (if
  multiple collections are configured)

- [ ] Allow navigating through panes with shift+arrow keys. Within each pane, some line
  should be highlighted (like a cursor), and we can move through lines with up and down
  arrow keys. Hitting enter should play the track. The line highlight should be a light
  gray.

- [ ] Allow toggling a "play lock" feature. When play lock is enabled, if the user
  tries to play a track that is interrupting current play, prompt them to ensure they
  want to interrupt the currently playing track.

- [ ] file explorer panes should support a true tree-style view, with folders being
  able to be either clicked into (current behavior) or simply expanded.

- [ ] add the ability to list connected USB devices to the server and, for each USB
  device, create a menu configuration that allows pushing playlists to the USB in the
  rekorkbox format so that I can play the playlists on an XDJ-1000MK2. This might be a
  very complicated task, so feel free to propose a way to break it up to make it easier
  for you.

# Completed tasks

- [x] reduce text padding in dev column, keep background white. make it tighter, better
  use of space while still retaining style

- [x] add a waveform for the song above the track scrobbler. should be space efficient,
  minimal, but still legible.

- [x] add a play queue & history pane type that shows the now-playing track highlighted
  with up to three rows of song history above it and any queued songs below it. Like
  all panes, allow songs to be dragged into it

- [x] allow tracks (or track files) to be right-clicked and provide options for: play, add to queue,
  play next, add to playlist (with submenu to select playlist), rescan metadata. Add a
  similar rightclick menu to folders that includes add all to queue, play all next, and
  rescan metadata.

- [x] make whole song row draggable - remove "drag" icon. Also remove the play icon,
  and simply play the song when normally left-clicked (unless dragging)

- [x] add a pane "focus" state that can be entered by clicking the pane. when a pane is
  highlighted, pressing "x" closes the pane. "o" opens a new pane. when a new blank
  pane is opened, the user can click to select what type of pane it is (e.g. playlist,
  collection, now playing information)

- [x] if the user attempts to open a duplicate pane (e.g. clicks the devlog icon again
  or selects a playlist from fuzzy search that is already open), simply focus on the
  existing pane and do not open a new one.

- [x] if there are multiple collections configured, add a collection selector to a file
  browsing pane

- [x] the Now Playing pane type should be mostly the album art - the scrobbler, play
  controls, and text should be packed in tightly and space efficiently while still
  maintaing modern style. There should be no padding for the album art - this pane
  should be about the art and otherwise very efficient.

- [x] panes should be draggable by their title bars, and new placement should be
  previewed somehow

- [x] Create a config window (overlay popup similar to the search window) that can be
  invoked either by searching "settings" or "config" or "options" or similar, or by
  clicking a gear icon at the bottom of the left toolbar. Allow the user to configure
  - dark mode (you should add this)
  - condensed or full track line view
    - you need to add condensed, which should be the default. This moves track name,
      artist, duration, album all to one line. Make text as small as it needs to be and
      use the good gray dimming style you've been using to differentiate fields. 
    - The existing style for each track line is called "full" and should be preserved
      as that option.
  - Allow the user to add and remove collections. These are simply file paths that are
    actively scanned for tracks. 
