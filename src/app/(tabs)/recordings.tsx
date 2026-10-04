import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { useVideoPlayer, VideoView } from 'expo-video';
import { ChannelLogo } from '@/components/ChannelLogo';
import { useRecordings } from '@/context/RecordingsContext';
import { useLanguage } from '@/context/LanguageContext';
import { showAlert } from '@/lib/appAlert';
import {
  formatBytes,
  formatDuration,
  type RecordingItem,
} from '@/lib/recorder';
import { getInitials } from '@/lib/api';
import { colors } from '@/theme/colors';

type FilterType = 'all' | 'tv' | 'radio';

export default function RecordingsScreen() {
  const { t } = useLanguage();
  const {
    recordings,
    deleteRecording,
    renameRecording,
    shareRecording,
    saveRecordingToLocal,
  } = useRecordings();

  const [filter, setFilter] = useState<FilterType>('all');
  const [playingItem, setPlayingItem] = useState<RecordingItem | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<RecordingItem | null>(null);
  const [newTitle, setNewTitle] = useState('');

  const filtered = recordings.filter((r) => {
    if (filter === 'all') return true;
    return r.type === filter;
  });

  const totalBytes = recordings.reduce((acc, r) => acc + r.sizeBytes, 0);

  const handleDelete = (item: RecordingItem) => {
    showAlert(t('rec.deleteConfirm'), `${item.title}\n${t('rec.deleteBody')}`, [
      { text: t('rec.cancel'), style: 'cancel' },
      {
        text: t('rec.delete'),
        style: 'destructive',
        onPress: () => deleteRecording(item.id),
      },
    ], 'trash');
  };

  const handleShare = async (item: RecordingItem) => {
    try {
      await shareRecording(item.id);
    } catch (e) {
      showAlert(
        t('rec.share'),
        e instanceof Error ? e.message : 'Could not share recording',
        undefined,
        'danger',
      );
    }
  };

  const handleSaveLocal = async (item: RecordingItem) => {
    if (savingId) return;
    setSavingId(item.id);
    try {
      const res = await saveRecordingToLocal(item.id);
      if (res.success) {
        showAlert(t('rec.saveLocal'), t('rec.savedLocalSuccess'), undefined, 'info');
      } else if (res.message && res.message !== 'Permission denied') {
        showAlert(t('rec.saveLocal'), res.message, undefined, 'danger');
      }
    } catch (e) {
      showAlert(
        t('rec.saveLocal'),
        e instanceof Error ? e.message : 'Could not save recording',
        undefined,
        'danger'
      );
    } finally {
      setSavingId(null);
    }
  };

  const startRename = (item: RecordingItem) => {
    setEditingItem(item);
    setNewTitle(item.title);
  };

  const submitRename = () => {
    if (editingItem && newTitle.trim()) {
      renameRecording(editingItem.id, newTitle.trim());
    }
    setEditingItem(null);
  };

  return (
    <View style={styles.root}>
      {/* Header Info / Storage Summary */}
      {recordings.length > 0 && (
        <View style={styles.summaryBar}>
          <Text style={styles.summaryText}>
            {t('rec.total', {
              count: recordings.length,
              size: formatBytes(totalBytes),
            })}
          </Text>
          <View style={styles.filterRow}>
            {(['all', 'tv', 'radio'] as const).map((f) => (
              <Pressable
                key={f}
                style={[styles.filterChip, filter === f && styles.filterChipActive]}
                onPress={() => setFilter(f)}
              >
                <Text
                  style={[
                    styles.filterText,
                    filter === f && styles.filterTextActive,
                  ]}
                >
                  {f === 'all'
                    ? t('cat.all')
                    : f === 'tv'
                      ? t('tab.tv')
                      : t('tab.radio')}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {/* Recordings List */}
      {filtered.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View style={styles.emptyIconWrap}>
            <Ionicons name="videocam-outline" size={48} color={colors.textMuted} />
          </View>
          <Text style={styles.emptyTitle}>{t('rec.emptyTitle')}</Text>
          <Text style={styles.emptyBody}>{t('rec.emptyBody')}</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Pressable
                style={styles.cardMain}
                onPress={() => setPlayingItem(item)}
              >
                <View style={styles.thumbBox}>
                  {item.channelLogo ? (
                    <ChannelLogo
                      src={[item.channelLogo]}
                      fallbackText={getInitials(item.channelName)}
                      size={54}
                    />
                  ) : (
                    <View style={styles.thumbPlaceholder}>
                      <Ionicons
                        name={item.type === 'tv' ? 'tv' : 'radio'}
                        size={28}
                        color={colors.primary}
                      />
                    </View>
                  )}
                  <View style={styles.playOverlay}>
                    <Ionicons name="play" size={20} color={colors.white} />
                  </View>
                </View>

                <View style={styles.cardInfo}>
                  <View style={styles.titleRow}>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <View
                      style={[
                        styles.typeBadge,
                        item.type === 'tv' ? styles.tvBadge : styles.radioBadge,
                      ]}
                    >
                      <Text style={styles.typeText}>
                        {item.type.toUpperCase()}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.cardChannel} numberOfLines={1}>
                    {item.channelName}
                  </Text>

                  <View style={styles.metaRow}>
                    <Text style={styles.metaText}>
                      ⏱ {formatDuration(item.durationSeconds)}
                    </Text>
                    <Text style={styles.metaDot}>•</Text>
                    <Text style={styles.metaText}>
                      💾 {formatBytes(item.sizeBytes)}
                    </Text>
                    <Text style={styles.metaDot}>•</Text>
                    <Text style={styles.metaText}>
                      {new Date(item.createdAt).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </Text>
                  </View>
                </View>
              </Pressable>

              <View style={styles.cardActions}>
                <Pressable
                  style={styles.actionBtn}
                  onPress={() => setPlayingItem(item)}
                  hitSlop={6}
                >
                  <Ionicons name="play-circle" size={20} color={colors.accent} />
                </Pressable>
                <Pressable
                  style={styles.actionBtn}
                  onPress={() => handleShare(item)}
                  hitSlop={6}
                >
                  <Ionicons name="share-outline" size={19} color={colors.text} />
                </Pressable>
                <Pressable
                  style={styles.actionBtn}
                  onPress={() => handleSaveLocal(item)}
                  disabled={savingId === item.id}
                  hitSlop={6}
                >
                  {savingId === item.id ? (
                    <ActivityIndicator size="small" color={colors.accent} />
                  ) : (
                    <Ionicons name="download-outline" size={19} color={colors.text} />
                  )}
                </Pressable>
                <Pressable
                  style={styles.actionBtn}
                  onPress={() => startRename(item)}
                  hitSlop={6}
                >
                  <Ionicons name="pencil-outline" size={18} color={colors.text} />
                </Pressable>
                <Pressable
                  style={styles.actionBtn}
                  onPress={() => handleDelete(item)}
                  hitSlop={6}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.danger} />
                </Pressable>
              </View>
            </View>
          )}
        />
      )}

      {/* Playback Modal */}
      {playingItem && (
        <PlayerModal
          item={playingItem}
          onClose={() => setPlayingItem(null)}
          onShare={() => handleShare(playingItem)}
          onSaveLocal={() => handleSaveLocal(playingItem)}
          isSaving={savingId === playingItem.id}
        />
      )}

      {/* Rename Modal */}
      {editingItem && (
        <Modal
          visible
          transparent
          animationType="fade"
          onRequestClose={() => setEditingItem(null)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.renameBox}>
              <Text style={styles.renameHeading}>{t('rec.rename')}</Text>
              <TextInput
                style={styles.renameInput}
                value={newTitle}
                onChangeText={setNewTitle}
                autoFocus
                selectTextOnFocus
              />
              <View style={styles.renameActions}>
                <Pressable
                  style={[styles.renameBtn, styles.renameBtnCancel]}
                  onPress={() => setEditingItem(null)}
                >
                  <Text style={styles.renameCancelText}>{t('rec.cancel')}</Text>
                </Pressable>
                <Pressable
                  style={[styles.renameBtn, styles.renameBtnSave]}
                  onPress={submitRename}
                >
                  <Text style={styles.renameSaveText}>{t('rec.save')}</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      )}
    </View>
  );
}

function PlayerModal({
  item,
  onClose,
  onShare,
  onSaveLocal,
  isSaving,
}: {
  item: RecordingItem;
  onClose: () => void;
  onShare: () => void;
  onSaveLocal: () => void;
  isSaving?: boolean;
}) {
  const { t } = useLanguage();
  const videoRef = useState<VideoView | null>(null);
  const player = useVideoPlayer(item.fileUri, (p) => {
    p.loop = false;
    p.staysActiveInBackground = false;
    p.play();
  });

  useEffect(() => {
    return () => {
      try {
        player.pause();
      } catch {}
    };
  }, [player]);

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={styles.playerModalRoot}>
        <View style={styles.playerHeader}>
          <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={12}>
            <Ionicons name="close" size={26} color={colors.white} />
          </Pressable>
          <View style={styles.playerTitleWrap}>
            <Text style={styles.playerTitle} numberOfLines={1}>
              {item.title}
            </Text>
            <Text style={styles.playerSub}>
              {item.channelName} · {formatDuration(item.durationSeconds)} · {formatBytes(item.sizeBytes)}
            </Text>
          </View>
          <Pressable
            onPress={onSaveLocal}
            disabled={isSaving}
            style={styles.closeBtn}
            hitSlop={12}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color={colors.white} />
            ) : (
              <Ionicons name="download-outline" size={22} color={colors.white} />
            )}
          </Pressable>
          <Pressable
            onPress={async () => {
              try {
                await (videoRef[0] as VideoView | null)?.startPictureInPicture();
              } catch (e) {
                console.warn('[PlayerModal] PiP failed:', e);
              }
            }}
            style={styles.closeBtn}
            hitSlop={12}
          >
            <MaterialIcons name="picture-in-picture-alt" size={22} color={colors.white} />
          </Pressable>
          <Pressable onPress={onShare} style={styles.closeBtn} hitSlop={12}>
            <Ionicons name="share-outline" size={22} color={colors.white} />
          </Pressable>
        </View>

        <View style={styles.playerBody}>
          <VideoView
            ref={(r) => videoRef[1](r)}
            player={player}
            style={styles.videoPlayer}
            nativeControls
            contentFit="contain"
            allowsPictureInPicture
            startsPictureInPictureAutomatically
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  summaryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  summaryText: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 6,
  },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  filterChipActive: {
    backgroundColor: colors.primary,
  },
  filterText: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  filterTextActive: {
    color: colors.white,
  },
  listContent: {
    padding: 16,
    gap: 12,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  cardMain: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 12,
  },
  thumbBox: {
    position: 'relative',
    width: 60,
    height: 60,
    borderRadius: 10,
    backgroundColor: colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  playOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardInfo: {
    flex: 1,
    gap: 3,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  typeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  tvBadge: {
    backgroundColor: 'rgba(26, 115, 232, 0.2)',
  },
  radioBadge: {
    backgroundColor: 'rgba(34, 197, 94, 0.2)',
  },
  typeText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.text,
  },
  cardChannel: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '500',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  metaText: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '500',
  },
  metaDot: {
    color: colors.border,
    fontSize: 10,
  },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.05)',
  },
  actionBtn: {
    padding: 4,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 12,
  },
  emptyIconWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  emptyBody: {
    color: colors.textMuted,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  playerModalRoot: {
    flex: 1,
    backgroundColor: '#000',
  },
  playerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 54,
    paddingBottom: 16,
    backgroundColor: 'rgba(16, 24, 39, 0.95)',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  closeBtn: {
    padding: 6,
  },
  playerTitleWrap: {
    flex: 1,
  },
  playerTitle: {
    color: colors.white,
    fontSize: 16,
    fontWeight: '700',
  },
  playerSub: {
    color: colors.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  playerBody: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: '#000',
  },
  videoPlayer: {
    width: '100%',
    height: '100%',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  renameBox: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 20,
    gap: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  renameHeading: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  renameInput: {
    backgroundColor: colors.surfaceElevated,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: colors.text,
    fontSize: 15,
    borderWidth: 1,
    borderColor: colors.border,
  },
  renameActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  renameBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  renameBtnCancel: {
    backgroundColor: 'transparent',
  },
  renameCancelText: {
    color: colors.textMuted,
    fontWeight: '600',
  },
  renameBtnSave: {
    backgroundColor: colors.primary,
  },
  renameSaveText: {
    color: colors.white,
    fontWeight: '700',
  },
});
