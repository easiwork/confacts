const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

class JournalDatabase {
  constructor() {
    const dbPath = path.join(__dirname, "../data/entities.db");

    // Ensure data directory exists
    const dataDir = path.dirname(dbPath);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    this.db = new Database(dbPath);
    this.initializeTables();
  }

  initializeTables() {
    try {
      // Create entities table
      this.db.exec(`
        CREATE TABLE IF NOT EXISTS entities (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          entry_id TEXT NOT NULL,
          entity TEXT NOT NULL,
          alias TEXT NOT NULL,
          context TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // Create entity_aliases table for managing entity relationships
      this.db.exec(`
        CREATE TABLE IF NOT EXISTS entity_aliases (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          canonical_entity TEXT NOT NULL,
          alias TEXT NOT NULL,
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          UNIQUE(canonical_entity, alias)
        )
      `);

      // Create indexes for better performance
      this.db.exec(`
        CREATE INDEX IF NOT EXISTS idx_entities_entry_id ON entities(entry_id);
        CREATE INDEX IF NOT EXISTS idx_entities_entity ON entities(entity);
        CREATE INDEX IF NOT EXISTS idx_entities_alias ON entities(alias);
        CREATE INDEX IF NOT EXISTS idx_entity_aliases_canonical ON entity_aliases(canonical_entity);
      `);

      console.log("Database tables initialized successfully");
    } catch (error) {
      console.error("Error initializing database tables:", error);
      throw error;
    }
  }

  saveEntities(entryId, entities) {
    const deleteStmt = this.db.prepare(`
      DELETE FROM entities WHERE entry_id = ?
    `);

    const insertStmt = this.db.prepare(`
      INSERT INTO entities (entry_id, entity, alias, context)
      VALUES (?, ?, ?, ?)
    `);

    const saveTransaction = this.db.transaction((entryId, entities) => {
      // First, delete existing entities for this entry
      deleteStmt.run(entryId);

      // Then insert the new entities
      for (const entity of entities) {
        insertStmt.run(entryId, entity.entity, entity.alias, entity.context);
      }
    });

    saveTransaction(entryId, entities);
  }

  getEntityMentions(entity) {
    // First, get all aliases for this entity
    const aliases = this.getEntityAliases(entity);
    const allEntities = [entity, ...aliases];

    const placeholders = allEntities.map(() => "?").join(",");

    const stmt = this.db.prepare(`
      SELECT DISTINCT e.entry_id, e.entity, e.alias, e.context, e.created_at
      FROM entities e
      WHERE e.entity IN (${placeholders}) OR e.alias IN (${placeholders})
      ORDER BY e.created_at DESC
    `);

    return stmt.all(...allEntities, ...allEntities);
  }

  getEntityAliases(entity) {
    const stmt = this.db.prepare(`
      SELECT alias FROM entity_aliases 
      WHERE canonical_entity = ?
      UNION
      SELECT canonical_entity FROM entity_aliases 
      WHERE alias = ?
    `);

    const results = stmt.all(entity, entity);
    return results.map((row) => row.alias || row.canonical_entity);
  }

  mergeEntities(fromEntity, toEntity) {
    const transaction = this.db.transaction(() => {
      // Add alias relationship
      const aliasStmt = this.db.prepare(`
        INSERT OR IGNORE INTO entity_aliases (canonical_entity, alias)
        VALUES (?, ?)
      `);
      aliasStmt.run(toEntity, fromEntity);

      // Update existing entities to use the canonical entity
      const updateStmt = this.db.prepare(`
        UPDATE entities 
        SET entity = ?, alias = ?
        WHERE entity = ? OR alias = ?
      `);
      updateStmt.run(toEntity, toEntity, fromEntity, fromEntity);
    });

    transaction();
  }

  getAllEntities() {
    const stmt = this.db.prepare(`
      SELECT DISTINCT entity, context, COUNT(*) as mention_count
      FROM entities
      GROUP BY entity, context
      ORDER BY mention_count DESC, entity ASC
    `);

    return stmt.all();
  }

  searchEntities(query) {
    const stmt = this.db.prepare(`
      SELECT DISTINCT entity, context, COUNT(*) as mention_count
      FROM entities
      WHERE entity LIKE ? OR alias LIKE ?
      GROUP BY entity, context
      ORDER BY mention_count DESC, entity ASC
      LIMIT 20
    `);

    const searchTerm = `%${query}%`;
    return stmt.all(searchTerm, searchTerm);
  }

  getEntityCountForEntry(entryId) {
    const stmt = this.db.prepare(`
      SELECT COUNT(*) as count FROM entities WHERE entry_id = ?
    `);
    const result = stmt.get(entryId);
    return result.count;
  }

  close() {
    this.db.close();
  }
}

module.exports = JournalDatabase;
