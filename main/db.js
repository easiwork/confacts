const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");

class DatabaseManager {
  constructor() {
    // Ensure data directory exists
    const dataDir = path.join(__dirname, "..", "data");
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    this.db = new Database(path.join(dataDir, "entities.db"));
    this.initTables();
  }

  initTables() {
    // Create entries table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS entries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT UNIQUE NOT NULL,
        title TEXT,
        content TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create entities table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS entities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        type TEXT NOT NULL, -- 'person', 'place', 'media', etc.
        canonical_name TEXT, -- for merged entities
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create entity_aliases table for handling different names for same entity
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS entity_aliases (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        entity_id INTEGER NOT NULL,
        alias TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (entity_id) REFERENCES entities (id) ON DELETE CASCADE,
        UNIQUE(entity_id, alias)
      )
    `);

    // Create entry_entities junction table (many-to-many)
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS entry_entities (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        entry_id INTEGER NOT NULL,
        entity_id INTEGER NOT NULL,
        mention_text TEXT NOT NULL, -- the actual text that was mentioned
        context TEXT, -- surrounding text for context
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (entry_id) REFERENCES entries (id) ON DELETE CASCADE,
        FOREIGN KEY (entity_id) REFERENCES entities (id) ON DELETE CASCADE,
        UNIQUE(entry_id, entity_id, mention_text)
      )
    `);

    // Create indexes for better performance
    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_entries_date ON entries(date);
      CREATE INDEX IF NOT EXISTS idx_entities_name ON entities(name);
      CREATE INDEX IF NOT EXISTS idx_entities_type ON entities(type);
      CREATE INDEX IF NOT EXISTS idx_entity_aliases_alias ON entity_aliases(alias);
      CREATE INDEX IF NOT EXISTS idx_entry_entities_entry_id ON entry_entities(entry_id);
      CREATE INDEX IF NOT EXISTS idx_entry_entities_entity_id ON entry_entities(entity_id);
    `);
  }

  // Entry operations
  saveEntry(date, title, content) {
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO entries (date, title, content, updated_at)
      VALUES (?, ?, ?, CURRENT_TIMESTAMP)
    `);
    return stmt.run(date, title, content);
  }

  getEntry(date) {
    const stmt = this.db.prepare("SELECT * FROM entries WHERE date = ?");
    return stmt.get(date);
  }

  getAllEntries() {
    const stmt = this.db.prepare("SELECT * FROM entries ORDER BY date DESC");
    return stmt.all();
  }

  // Entity operations
  saveEntity(name, type, canonicalName = null) {
    const stmt = this.db.prepare(`
      INSERT OR IGNORE INTO entities (name, type, canonical_name)
      VALUES (?, ?, ?)
    `);
    const result = stmt.run(name, type, canonicalName);

    if (result.changes === 0) {
      // Entity already exists, return existing ID
      const getStmt = this.db.prepare(
        "SELECT id FROM entities WHERE name = ? AND type = ?"
      );
      return getStmt.get(name, type);
    }

    return { id: result.lastInsertRowid, name, type, canonicalName };
  }

  addEntityAlias(entityId, alias) {
    const stmt = this.db.prepare(`
      INSERT OR IGNORE INTO entity_aliases (entity_id, alias)
      VALUES (?, ?)
    `);
    return stmt.run(entityId, alias);
  }

  findEntityByName(name, type = null) {
    let query = "SELECT * FROM entities WHERE name = ?";
    let params = [name];

    if (type) {
      query += " AND type = ?";
      params.push(type);
    }

    const stmt = this.db.prepare(query);
    return stmt.get(...params);
  }

  findEntityByAlias(alias, type = null) {
    let query = `
      SELECT e.* FROM entities e
      JOIN entity_aliases ea ON e.id = ea.entity_id
      WHERE ea.alias = ?
    `;
    let params = [alias];

    if (type) {
      query += " AND e.type = ?";
      params.push(type);
    }

    const stmt = this.db.prepare(query);
    return stmt.get(...params);
  }

  getAllEntities() {
    const stmt = this.db.prepare(`
      SELECT e.*, 
             GROUP_CONCAT(ea.alias, '|') as aliases,
             COUNT(ee.id) as mention_count
      FROM entities e
      LEFT JOIN entity_aliases ea ON e.id = ea.entity_id
      LEFT JOIN entry_entities ee ON e.id = ee.entity_id
      GROUP BY e.id
      ORDER BY e.name
    `);
    return stmt.all();
  }

  // Entry-Entity relationship operations
  linkEntryToEntity(entryId, entityId, mentionText, context = null) {
    const stmt = this.db.prepare(`
      INSERT OR IGNORE INTO entry_entities (entry_id, entity_id, mention_text, context)
      VALUES (?, ?, ?, ?)
    `);
    return stmt.run(entryId, entityId, mentionText, context);
  }

  getEntityMentions(entityId) {
    const stmt = this.db.prepare(`
      SELECT ee.*, e.date, e.title
      FROM entry_entities ee
      JOIN entries e ON ee.entry_id = e.id
      WHERE ee.entity_id = ?
      ORDER BY e.date DESC
    `);
    return stmt.all(entityId);
  }

  getEntryEntities(entryId) {
    const stmt = this.db.prepare(`
      SELECT en.*, ee.mention_text, ee.context
      FROM entry_entities ee
      JOIN entities en ON ee.entity_id = en.id
      WHERE ee.entry_id = ?
    `);
    return stmt.all(entryId);
  }

  // Merge entities (for handling aliases)
  mergeEntities(sourceEntityId, targetEntityId) {
    const transaction = this.db.transaction(() => {
      // Move all aliases from source to target
      const moveAliasesStmt = this.db.prepare(`
        UPDATE entity_aliases 
        SET entity_id = ? 
        WHERE entity_id = ?
      `);
      moveAliasesStmt.run(targetEntityId, sourceEntityId);

      // Move all entry relationships from source to target
      const moveRelationsStmt = this.db.prepare(`
        UPDATE entry_entities 
        SET entity_id = ? 
        WHERE entity_id = ?
      `);
      moveRelationsStmt.run(targetEntityId, sourceEntityId);

      // Delete the source entity
      const deleteStmt = this.db.prepare("DELETE FROM entities WHERE id = ?");
      deleteStmt.run(sourceEntityId);
    });

    return transaction();
  }

  close() {
    this.db.close();
  }
}

module.exports = DatabaseManager;
