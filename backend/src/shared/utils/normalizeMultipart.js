function walk(field) {
  if (Array.isArray(field)) {
    return field.map(walk);
  }

  if (field && typeof field === "object") {
    if ("file" in field) {
      return field;
    }

    if ("value" in field) {
      return field.value;
    }
  }

  return field;
}

export function normaliserMultipart(field) {
  const parsed = walk(field);

  if (typeof parsed === "string") {
    const trimmed = parsed.trim().replace(/,\s*(\}|\])/, "$1");

    if (
      (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
      (trimmed.startsWith("[") && trimmed.endsWith("]"))
    ) {
      try {
        return JSON.parse(trimmed);
      } catch {
        return parsed;
      }
    }
  }

  return parsed;
}

export function normaliserEtInjecterData(body) {
  if (!body || !body.data) {
    return body;
  }

  const normaliser = normaliserMultipart;
  const dataObj = normaliser(body.data);

  if (dataObj && typeof dataObj === "object" && !Array.isArray(dataObj)) {
    for (const key in body) {
      if (key === "data") {
        continue;
      }

      const orig = body[key];

      if (orig && typeof orig === "object" && "file" in orig) {
        dataObj[key] = orig;
      } else if (!(key in dataObj)) {
        dataObj[key] = normaliser(orig);
      }
    }

    return dataObj;
  }

  if (Array.isArray(dataObj)) {
    return dataObj;
  }

  return body;
}
