export const MediaLibrary: any = {
  requestPermissionsAsync: async () => ({ status: 'undetermined' }),
  Asset: {
    create: async () => null,
  },
};

export const LegacyMediaLibrary: any = {
  saveToLibraryAsync: async () => null,
  createAssetAsync: async () => null,
};
