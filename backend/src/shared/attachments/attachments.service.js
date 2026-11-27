export function createSavedAttachment({ filename, contentType, rapportId }) {
  return {
    filename,
    contentType,
    ...(rapportId ? { _id: rapportId } : {}),
  };
}
