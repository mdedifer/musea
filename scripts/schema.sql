PRAGMA foreign_keys = ON;

CREATE TABLE museum (
  id TEXT PRIMARY KEY,
  info TEXT NOT NULL
) STRICT;

CREATE TABLE floor (
  museum_id TEXT NOT NULL REFERENCES museum(id),
  id TEXT NOT NULL,
  level INTEGER NOT NULL,
  name TEXT NOT NULL,
  PRIMARY KEY (museum_id, id),
  UNIQUE (museum_id, level)
) STRICT;

CREATE TABLE collection (
  museum_id TEXT NOT NULL REFERENCES museum(id),
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  color TEXT NOT NULL,
  PRIMARY KEY (museum_id, id)
) STRICT;

CREATE TABLE room (
  museum_id TEXT NOT NULL,
  id TEXT NOT NULL,
  floor_id TEXT NOT NULL,
  number TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('gallery', 'passage')),
  title TEXT NOT NULL,
  collection_id TEXT,
  intro TEXT NOT NULL,
  polygon TEXT NOT NULL,
  sources TEXT NOT NULL,
  PRIMARY KEY (museum_id, id),
  FOREIGN KEY (museum_id, floor_id) REFERENCES floor(museum_id, id),
  FOREIGN KEY (museum_id, collection_id) REFERENCES collection(museum_id, id)
) STRICT;

CREATE TABLE connection (
  museum_id TEXT NOT NULL,
  from_room TEXT NOT NULL,
  to_room TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('door', 'stairs', 'lift')),
  PRIMARY KEY (museum_id, from_room, to_room, kind),
  CHECK (from_room <> to_room),
  FOREIGN KEY (museum_id, from_room) REFERENCES room(museum_id, id),
  FOREIGN KEY (museum_id, to_room) REFERENCES room(museum_id, id)
) STRICT;

CREATE TABLE artist (
  museum_id TEXT NOT NULL REFERENCES museum(id),
  id TEXT NOT NULL,
  name TEXT NOT NULL,
  born INTEGER,
  died INTEGER,
  PRIMARY KEY (museum_id, id)
) STRICT;

CREATE TABLE artwork (
  museum_id TEXT NOT NULL,
  id TEXT NOT NULL,
  room_id TEXT NOT NULL,
  artist_id TEXT NOT NULL,
  title TEXT NOT NULL,
  original_title TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('painting', 'sculpture', 'object')),
  date TEXT NOT NULL,
  medium TEXT NOT NULL,
  dimensions TEXT NOT NULL,
  priority INTEGER NOT NULL CHECK (priority BETWEEN 1 AND 3),
  minutes REAL NOT NULL CHECK (minutes > 0),
  summary TEXT NOT NULL,
  description TEXT NOT NULL,
  image TEXT NOT NULL,
  sources TEXT NOT NULL,
  PRIMARY KEY (museum_id, id),
  FOREIGN KEY (museum_id, room_id) REFERENCES room(museum_id, id),
  FOREIGN KEY (museum_id, artist_id) REFERENCES artist(museum_id, id)
) STRICT;

-- The general text and priority are in artwork. This table has the other interests.
CREATE TABLE story (
  museum_id TEXT NOT NULL,
  artwork_id TEXT NOT NULL,
  interest TEXT NOT NULL CHECK (interest IN ('history', 'technique', 'curiosities')),
  text TEXT NOT NULL,
  priority INTEGER NOT NULL CHECK (priority BETWEEN 1 AND 3),
  PRIMARY KEY (museum_id, artwork_id, interest),
  FOREIGN KEY (museum_id, artwork_id) REFERENCES artwork(museum_id, id)
) STRICT;

CREATE TABLE audio_clip (
  museum_id TEXT NOT NULL REFERENCES museum(id),
  owner_type TEXT NOT NULL CHECK (owner_type IN ('room', 'artwork')),
  owner_id TEXT NOT NULL,
  interest TEXT NOT NULL CHECK (interest IN ('general', 'history', 'technique', 'curiosities')),
  file TEXT NOT NULL,
  seconds REAL NOT NULL CHECK (seconds > 0),
  PRIMARY KEY (museum_id, owner_type, owner_id, interest)
) STRICT;
