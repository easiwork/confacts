import Fuse from "fuse.js";

class EntityLinker {
  constructor() {
    this.entityCache = new Map();
    this.fuseOptions = {
      keys: ["entity", "alias"],
      threshold: 0.4, // Lower threshold means more strict matching
      includeScore: true,
      includeMatches: true,
    };
  }

  // Process content to add entity links
  static async processContent(content, onEntityClick, theme) {
    try {
      // Get all entities from database
      const result = await window.electronAPI.getAllEntities();
      if (!result.success || !result.entities || result.entities.length === 0) {
        return content;
      }

      const allEntities = result.entities;
      let processedContent = content;

      // Group entities by name to get the most common context
      const entityMap = new Map();
      allEntities.forEach((entity) => {
        const entityName = entity.entity;
        if (
          !entityMap.has(entityName) ||
          entity.mention_count > entityMap.get(entityName).mention_count
        ) {
          entityMap.set(entityName, entity);
        }
      });

      // Create links for each unique entity
      entityMap.forEach((entity) => {
        const entityName = entity.entity;
        // Escape special regex characters
        const escapedName = entityName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        // Create a regex that matches the entity name as a whole word
        const regex = new RegExp(`\\b${escapedName}\\b`, "gi");

        // Replace with a clickable link
        processedContent = processedContent.replace(regex, (match) => {
          return `<span class="entity-link ${theme}" data-entity="${entityName}" data-context="${
            entity.context || "general"
          }" onclick="window.handleEntityClick('${entityName}')">${match}</span>`;
        });
      });

      return processedContent;
    } catch (error) {
      console.error("Error processing content with entity links:", error);
      return content;
    }
  }

  // Extract entities from text using compromise
  async extractEntities(text) {
    try {
      // Note: In a real implementation, you'd use compromise here
      // For now, we'll use a simple regex-based approach
      const entities = [];

      // Simple patterns for common entities
      const patterns = {
        person: /\b[A-Z][a-z]+ [A-Z][a-z]+\b/g, // "John Smith"
        place: /\b[A-Z][a-z]+(?: [A-Z][a-z]+)*\b/g, // "New York", "San Francisco"
        organization:
          /\b[A-Z][a-z]+(?: [A-Z][a-z]+)* (?:Inc|Corp|LLC|Ltd|Company|Co)\b/g,
      };

      Object.entries(patterns).forEach(([type, pattern]) => {
        const matches = text.match(pattern);
        if (matches) {
          matches.forEach((match) => {
            entities.push({
              entity: match,
              type: type,
              context: this.getContext(text, match),
            });
          });
        }
      });

      return entities;
    } catch (error) {
      console.error("Error extracting entities:", error);
      return [];
    }
  }

  // Get context around an entity mention
  getContext(text, entity, contextLength = 50) {
    const index = text.indexOf(entity);
    if (index === -1) return "";

    const start = Math.max(0, index - contextLength);
    const end = Math.min(text.length, index + entity.length + contextLength);

    let context = text.substring(start, end);
    if (start > 0) context = "..." + context;
    if (end < text.length) context = context + "...";

    return context;
  }

  // Find similar entities using fuzzy matching
  async findSimilarEntities(entity, allEntities) {
    if (!allEntities || allEntities.length === 0) return [];

    const fuse = new Fuse(allEntities, this.fuseOptions);
    const results = fuse.search(entity);

    return results
      .filter((result) => result.score < 0.6) // Only return reasonably similar matches
      .map((result) => ({
        ...result.item,
        similarity: 1 - result.score,
      }));
  }

  // Create entity link component
  createEntityLink(entity, theme, onEntityClick) {
    return `<span class="entity-link ${theme}" data-entity="${entity}" onclick="window.handleEntityClick('${entity}')">${entity}</span>`;
  }

  // Process text to add entity links
  async processTextWithLinks(text, onEntityClick, theme) {
    try {
      // Get all entities from database
      const allEntities = await this.getAllEntities();

      // Extract entities from current text
      const currentEntities = await this.extractEntities(text);

      let processedText = text;

      // For each entity in the current text, check if it should be linked
      currentEntities.forEach((entity) => {
        const similarEntities = this.findSimilarEntities(
          entity.entity,
          allEntities
        );

        if (similarEntities.length > 0) {
          // Create a link for this entity
          const link = this.createEntityLink(
            entity.entity,
            theme,
            onEntityClick
          );
          const regex = new RegExp(
            `\\b${entity.entity.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`,
            "g"
          );
          processedText = processedText.replace(regex, link);
        }
      });

      return processedText;
    } catch (error) {
      console.error("Error processing text with links:", error);
      return text;
    }
  }

  // Get all entities from database
  async getAllEntities() {
    try {
      const result = await window.electronAPI.getAllEntities();
      return result.success ? result.entities : [];
    } catch (error) {
      console.error("Error getting all entities:", error);
      return [];
    }
  }

  // Merge two entities
  async mergeEntities(fromEntity, toEntity) {
    try {
      const result = await window.electronAPI.mergeEntities({
        fromEntity,
        toEntity,
      });
      return result.success;
    } catch (error) {
      console.error("Error merging entities:", error);
      return false;
    }
  }

  // Get entity mentions
  async getEntityMentions(entity) {
    try {
      const result = await window.electronAPI.getEntityMentions(entity);
      return result.success ? result.mentions : [];
    } catch (error) {
      console.error("Error getting entity mentions:", error);
      return [];
    }
  }

  // Disambiguate entities with the same name
  disambiguateEntities(entities) {
    const grouped = {};

    entities.forEach((entity) => {
      if (!grouped[entity.entity]) {
        grouped[entity.entity] = [];
      }
      grouped[entity.entity].push(entity);
    });

    const disambiguated = [];

    Object.entries(grouped).forEach(([name, entityList]) => {
      if (entityList.length === 1) {
        disambiguated.push(entityList[0]);
      } else {
        // Group by context to create disambiguated versions
        const contextGroups = {};

        entityList.forEach((entity) => {
          const context = this.getContextType(entity.context);
          if (!contextGroups[context]) {
            contextGroups[context] = [];
          }
          contextGroups[context].push(entity);
        });

        Object.entries(contextGroups).forEach(([context, contextEntities]) => {
          if (contextEntities.length === 1) {
            disambiguated.push({
              ...contextEntities[0],
              entity: `${name} (${context})`,
            });
          } else {
            contextEntities.forEach((entity, index) => {
              disambiguated.push({
                ...entity,
                entity: `${name} (${context} ${index + 1})`,
              });
            });
          }
        });
      }
    });

    return disambiguated;
  }

  // Get context type from context string
  getContextType(context) {
    if (!context) return "General";

    const lowerContext = context.toLowerCase();

    if (
      lowerContext.includes("work") ||
      lowerContext.includes("office") ||
      lowerContext.includes("company")
    ) {
      return "Work";
    }
    if (
      lowerContext.includes("home") ||
      lowerContext.includes("family") ||
      lowerContext.includes("personal")
    ) {
      return "Personal";
    }
    if (
      lowerContext.includes("school") ||
      lowerContext.includes("university") ||
      lowerContext.includes("college")
    ) {
      return "School";
    }
    if (
      lowerContext.includes("travel") ||
      lowerContext.includes("vacation") ||
      lowerContext.includes("trip")
    ) {
      return "Travel";
    }

    return "General";
  }
}

// Create a global instance
const entityLinker = new EntityLinker();

// Make it available globally for the main process
window.entityLinker = entityLinker;

// Global click handler for entity links
window.handleEntityClick = (entity) => {
  // This will be handled by the React component
  if (window.onEntityClick) {
    window.onEntityClick(entity);
  }
};

export default EntityLinker;
