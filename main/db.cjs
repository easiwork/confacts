const Database = require("better-sqlite3");
const { fileURLToPath } = require("url");
const { dirname, join } = require("path");
const { mkdirSync } = require("fs");

const __dirname = __dirname || require("path").dirname(process.execPath);

let db;

async function initDatabase() {
  try {
    // Ensure data directory exists
    const dataDir = join(__dirname, "../data");
    mkdirSync(dataDir, { recursive: true });

    // Initialize database
    const dbPath = join(dataDir, "entities.db");
    db = new Database(dbPath);

    // Enable WAL mode for better concurrency
    db.pragma("journal_mode = WAL");

    // Create tables
    db.exec(`
      CREATE TABLE IF NOT EXISTS entities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        entry_id TEXT NOT NULL,
        entity TEXT NOT NULL,
        alias TEXT,
        context TEXT,
        entity_type TEXT,
        confidence REAL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );
      
      CREATE TABLE IF NOT EXISTS entity_mentions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        entity_id INTEGER,
        entry_id TEXT NOT NULL,
        mention_text TEXT NOT NULL,
        context TEXT,
        position_start INTEGER,
        position_end INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (entity_id) REFERENCES entities (id)
      );
      
      CREATE TABLE IF NOT EXISTS entity_aliases (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        entity_id INTEGER NOT NULL,
        alias TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (entity_id) REFERENCES entities (id)
      );
      
      CREATE INDEX IF NOT EXISTS idx_entities_entry_id ON entities(entry_id);
      CREATE INDEX IF NOT EXISTS idx_entities_entity ON entities(entity);
      CREATE INDEX IF NOT EXISTS idx_entity_mentions_entity_id ON entity_mentions(entity_id);
      CREATE INDEX IF NOT EXISTS idx_entity_mentions_entry_id ON entity_mentions(entry_id);
      CREATE INDEX IF NOT EXISTS idx_entity_aliases_entity_id ON entity_aliases(entity_id);
    `);

    console.log("Database initialized successfully");
  } catch (error) {
    console.error("Error initializing database:", error);
    throw error;
  }
}

async function saveEntities(entryId, entities) {
  if (!db) throw new Error("Database not initialized");

  const insertEntity = db.prepare(`
    INSERT INTO entities (entry_id, entity, alias, context, entity_type, confidence)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const insertMention = db.prepare(`
    INSERT INTO entity_mentions (entity_id, entry_id, mention_text, context, position_start, position_end)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const insertAlias = db.prepare(`
    INSERT INTO entity_aliases (entity_id, alias)
    VALUES (?, ?)
  `);

  const transaction = db.transaction(() => {
    for (const entity of entities) {
      const result = insertEntity.run(
        entryId,
        entity.entity,
        entity.alias || null,
        entity.context || null,
        entity.type || null,
        entity.confidence || 1.0
      );

      const entityId = result.lastInsertRowid;

      // Insert mention
      insertMention.run(
        entityId,
        entryId,
        entity.mention || entity.entity,
        entity.context || null,
        entity.position?.start || null,
        entity.position?.end || null
      );

      // Insert aliases if any
      if (entity.aliases && entity.aliases.length > 0) {
        for (const alias of entity.aliases) {
          insertAlias.run(entityId, alias);
        }
      }
    }
  });

  transaction();
}

async function getEntityMentions(entity) {
  if (!db) throw new Error("Database not initialized");

  const query = db.prepare(`
    SELECT 
      e.entity,
      e.alias,
      em.entry_id,
      em.mention_text,
      em.context,
      em.created_at
    FROM entities e
    JOIN entity_mentions em ON e.id = em.entity_id
    WHERE e.entity = ? OR e.alias = ?
    ORDER BY em.created_at DESC
  `);

  return query.all(entity, entity);
}

async function searchEntities(query) {
  if (!db) throw new Error("Database not initialized");

  const searchQuery = db.prepare(`
    SELECT DISTINCT
      e.entity,
      e.alias,
      e.entity_type,
      COUNT(em.id) as mention_count,
      MAX(em.created_at) as last_mentioned
    FROM entities e
    LEFT JOIN entity_mentions em ON e.id = em.entity_id
    WHERE e.entity LIKE ? OR e.alias LIKE ?
    GROUP BY e.entity, e.alias
    ORDER BY mention_count DESC, last_mentioned DESC
  `);

  const searchTerm = `%${query}%`;
  return searchQuery.all(searchTerm, searchTerm);
}

async function mergeEntities(fromEntity, toEntity) {
  if (!db) throw new Error("Database not initialized");

  const transaction = db.transaction(() => {
    // Get the target entity ID
    const getTargetEntity = db.prepare(
      "SELECT id FROM entities WHERE entity = ? LIMIT 1"
    );
    const targetEntity = getTargetEntity.get(toEntity);

    if (!targetEntity) {
      throw new Error(`Target entity "${toEntity}" not found`);
    }

    // Get all entities to merge
    const getSourceEntities = db.prepare(
      "SELECT id FROM entities WHERE entity = ? OR alias = ?"
    );
    const sourceEntities = getSourceEntities.all(fromEntity, fromEntity);

    if (sourceEntities.length === 0) {
      throw new Error(`Source entity "${fromEntity}" not found`);
    }

    // Update entity_mentions to point to target entity
    const updateMentions = db.prepare(`
      UPDATE entity_mentions 
      SET entity_id = ? 
      WHERE entity_id IN (${sourceEntities.map(() => "?").join(",")})
    `);
    updateMentions.run(targetEntity.id, ...sourceEntities.map((e) => e.id));

    // Add alias for the merged entity
    const insertAlias = db.prepare(
      "INSERT INTO entity_aliases (entity_id, alias) VALUES (?, ?)"
    );
    insertAlias.run(targetEntity.id, fromEntity);

    // Delete the source entities
    const deleteEntities = db.prepare(`
      DELETE FROM entities 
      WHERE id IN (${sourceEntities.map(() => "?").join(",")})
    `);
    deleteEntities.run(...sourceEntities.map((e) => e.id));
  });

  transaction();
}

async function getAllEntities() {
  if (!db) throw new Error("Database not initialized");

  const query = db.prepare(`
    SELECT DISTINCT
      e.entity,
      e.alias,
      e.entity_type,
      COUNT(em.id) as mention_count,
      MAX(em.created_at) as last_mentioned
    FROM entities e
    LEFT JOIN entity_mentions em ON e.id = em.entity_id
    GROUP BY e.entity, e.alias
    ORDER BY mention_count DESC, last_mentioned DESC
  `);

  return query.all();
}

function closeDatabase() {
  if (db) {
    db.close();
    db = null;
  }
}

module.exports = {
  initDatabase,
  saveEntities,
  getEntityMentions,
  searchEntities,
  mergeEntities,
  getAllEntities,
  closeDatabase,
};
