import nlp from "compromise";
import Fuse from "fuse.js";

class EntityLinker {
  constructor() {
    this.fuseOptions = {
      keys: ["name", "aliases"],
      threshold: 0.4, // Lower threshold = more strict matching
      includeScore: true,
      includeMatches: true,
    };
  }

  // Extract entities from text using compromise
  extractEntities(text) {
    const doc = nlp(text);
    const entities = [];

    // Extract people (proper nouns that are likely people)
    const people = doc.people().out("array");
    people.forEach((person) => {
      if (this.isValidEntity(person)) {
        entities.push({
          name: person,
          type: "person",
          mention: person,
        });
      }
    });

    // Extract places (locations, cities, countries, etc.)
    const places = doc.places().out("array");
    places.forEach((place) => {
      if (this.isValidEntity(place)) {
        entities.push({
          name: place,
          type: "place",
          mention: place,
        });
      }
    });

    // Extract organizations (companies, institutions, etc.)
    const organizations = doc.organizations().out("array");
    organizations.forEach((org) => {
      if (this.isValidEntity(org)) {
        entities.push({
          name: org,
          type: "organization",
          mention: org,
        });
      }
    });

    // Extract media (movies, books, songs, etc.)
    const media = this.extractMedia(text);
    media.forEach((item) => {
      entities.push({
        name: item,
        type: "media",
        mention: item,
      });
    });

    // Extract other proper nouns that might be entities
    const properNouns = doc.match("#ProperNoun").out("array");
    properNouns.forEach((noun) => {
      if (
        this.isValidEntity(noun) &&
        !this.isAlreadyExtracted(noun, entities)
      ) {
        entities.push({
          name: noun,
          type: "other",
          mention: noun,
        });
      }
    });

    return entities;
  }

  // Extract media entities (movies, books, songs, etc.)
  extractMedia(text) {
    const media = [];
    const doc = nlp(text);

    // Look for quoted titles (books, movies, songs)
    const quoted = text.match(/"([^"]+)"/g);
    if (quoted) {
      quoted.forEach((quote) => {
        const title = quote.replace(/"/g, "");
        if (title.length > 2 && title.length < 100) {
          media.push(title);
        }
      });
    }

    // Look for italicized titles
    const italicized = text.match(/\*([^*]+)\*/g);
    if (italicized) {
      italicized.forEach((italic) => {
        const title = italic.replace(/\*/g, "");
        if (title.length > 2 && title.length < 100) {
          media.push(title);
        }
      });
    }

    return media;
  }

  // Check if an entity is valid (not too short, not common words, etc.)
  isValidEntity(entity) {
    if (!entity || typeof entity !== "string") return false;

    const trimmed = entity.trim();
    if (trimmed.length < 2 || trimmed.length > 50) return false;

    // Filter out common words that aren't entities
    const commonWords = [
      "the",
      "and",
      "or",
      "but",
      "in",
      "on",
      "at",
      "to",
      "for",
      "of",
      "with",
      "by",
      "from",
      "up",
      "about",
      "into",
      "through",
      "during",
      "before",
      "after",
      "above",
      "below",
      "between",
      "among",
      "under",
      "over",
      "this",
      "that",
      "these",
      "those",
      "i",
      "you",
      "he",
      "she",
      "it",
      "we",
      "they",
      "me",
      "him",
      "her",
      "us",
      "them",
    ];

    if (commonWords.includes(trimmed.toLowerCase())) return false;

    // Must contain at least one letter
    if (!/[a-zA-Z]/.test(trimmed)) return false;

    return true;
  }

  // Check if entity is already in the list
  isAlreadyExtracted(entity, entities) {
    return entities.some(
      (e) =>
        e.name.toLowerCase() === entity.toLowerCase() ||
        e.mention.toLowerCase() === entity.toLowerCase()
    );
  }

  // Find similar entities using fuzzy matching
  findSimilarEntities(entityName, existingEntities, threshold = 0.4) {
    if (!existingEntities || existingEntities.length === 0) return [];

    const fuse = new Fuse(existingEntities, this.fuseOptions);
    const results = fuse.search(entityName);

    return results
      .filter((result) => result.score <= threshold)
      .map((result) => ({
        ...result.item,
        similarity: result.score,
      }));
  }

  // Link entities to existing ones or create new ones
  async linkEntities(entities, existingEntities = []) {
    const linkedEntities = [];

    for (const entity of entities) {
      // First, try exact match
      let existingEntity = existingEntities.find(
        (e) => e.name.toLowerCase() === entity.name.toLowerCase()
      );

      // If no exact match, try fuzzy matching
      if (!existingEntity) {
        const similar = this.findSimilarEntities(entity.name, existingEntities);
        if (similar.length > 0) {
          existingEntity = similar[0];
        }
      }

      if (existingEntity) {
        linkedEntities.push({
          ...entity,
          id: existingEntity.id,
          isExisting: true,
          similarity: existingEntity.similarity || 0,
        });
      } else {
        linkedEntities.push({
          ...entity,
          isExisting: false,
        });
      }
    }

    return linkedEntities;
  }

  // Generate context around an entity mention
  generateContext(text, entityMention, contextLength = 50) {
    const index = text.toLowerCase().indexOf(entityMention.toLowerCase());
    if (index === -1) return "";

    const start = Math.max(0, index - contextLength);
    const end = Math.min(
      text.length,
      index + entityMention.length + contextLength
    );

    let context = text.substring(start, end);

    // Try to start and end at word boundaries
    if (start > 0) {
      const wordStart = context.indexOf(" ");
      if (wordStart > 0) {
        context = context.substring(wordStart + 1);
      }
    }

    if (end < text.length) {
      const wordEnd = context.lastIndexOf(" ");
      if (wordEnd > 0) {
        context = context.substring(0, wordEnd);
      }
    }

    return context.trim();
  }

  // Process text and return entities with their positions
  processTextWithPositions(text) {
    const entities = this.extractEntities(text);
    const processedEntities = [];

    entities.forEach((entity) => {
      const regex = new RegExp(
        `\\b${this.escapeRegex(entity.mention)}\\b`,
        "gi"
      );
      let match;

      while ((match = regex.exec(text)) !== null) {
        processedEntities.push({
          ...entity,
          start: match.index,
          end: match.index + match[0].length,
          context: this.generateContext(text, entity.mention),
        });
      }
    });

    // Sort by position in text
    return processedEntities.sort((a, b) => a.start - b.start);
  }

  // Escape special regex characters
  escapeRegex(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  // Merge similar entities (for alias management)
  mergeSimilarEntities(entities, threshold = 0.3) {
    const merged = [];
    const processed = new Set();

    entities.forEach((entity) => {
      if (processed.has(entity.id)) return;

      const similar = entities.filter(
        (e) =>
          e.id !== entity.id &&
          !processed.has(e.id) &&
          this.calculateSimilarity(entity.name, e.name) >= threshold
      );

      if (similar.length > 0) {
        // Merge similar entities
        const mergedEntity = {
          ...entity,
          aliases: [entity.name, ...similar.map((e) => e.name)],
        };
        merged.push(mergedEntity);

        // Mark all similar entities as processed
        processed.add(entity.id);
        similar.forEach((e) => processed.add(e.id));
      } else {
        merged.push(entity);
        processed.add(entity.id);
      }
    });

    return merged;
  }

  // Calculate string similarity (simple Jaccard similarity)
  calculateSimilarity(str1, str2) {
    const set1 = new Set(str1.toLowerCase().split(""));
    const set2 = new Set(str2.toLowerCase().split(""));

    const intersection = new Set([...set1].filter((x) => set2.has(x)));
    const union = new Set([...set1, ...set2]);

    return intersection.size / union.size;
  }
}

export default EntityLinker;
