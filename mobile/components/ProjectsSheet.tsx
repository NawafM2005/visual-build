import { Image } from "expo-image";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  InputAccessoryView,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  useDeleteProject,
  useProjects,
  useRenameProject,
  type ProjectListItem,
} from "@/lib/projectsQuery";

const ACCESSORY_ID = "project-rename-done";

type Props = {
  visible: boolean;
  selectedProjectId: string | null;
  onClose: () => void;
  onSelectProject: (project: ProjectListItem) => void;
  onNewProject: () => void;
};

function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  const minutes = Math.floor((Date.now() - then) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

export function ProjectsSheet({
  visible,
  selectedProjectId,
  onClose,
  onSelectProject,
  onNewProject,
}: Props) {
  const { data: projects, isLoading, isError, refetch } = useProjects();
  const renameProject = useRenameProject();
  const deleteProject = useDeleteProject();

  // Inline rename state — tracked per project id.
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  function startRename(p: ProjectListItem) {
    setRenamingId(p.id);
    setRenameValue(p.name);
  }
  function cancelRename() {
    setRenamingId(null);
    setRenameValue("");
  }
  async function commitRename() {
    if (!renamingId) return;
    const name = renameValue.trim();
    if (!name) {
      cancelRename();
      return;
    }
    renameProject.mutate({ id: renamingId, name });
    cancelRename();
  }

  function confirmDelete(p: ProjectListItem) {
    Alert.alert(
      "Delete project?",
      `"${p.name}" and all of its generations will be permanently removed. This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            deleteProject.mutate(p.id);
            if (selectedProjectId === p.id) onClose();
          },
        },
      ],
    );
  }

  const renderItem = ({ item }: { item: ProjectListItem }) => {
    const isSelected = item.id === selectedProjectId;
    const isRenaming = renamingId === item.id;
    return (
      <Pressable
        onPress={() => {
          if (isRenaming) return;
          onSelectProject(item);
          onClose();
        }}
        onLongPress={() => confirmDelete(item)}
        className={`flex-row gap-3 px-4 py-3 border-b border-border ${
          isSelected ? "bg-brand/10" : ""
        } active:bg-muted`}
      >
        <View className="w-[72px] h-[54px] rounded-lg bg-muted overflow-hidden">
          {item.originalUrl ? (
            <Image
              source={{ uri: item.originalUrl }}
              contentFit="cover"
              style={{ width: 72, height: 54 }}
              transition={120}
              cachePolicy="memory-disk"
              recyclingKey={item.id}
            />
          ) : null}
        </View>
        <View className="flex-1 justify-center">
          {isRenaming ? (
            <TextInput
              value={renameValue}
              onChangeText={setRenameValue}
              onSubmitEditing={commitRename}
              onBlur={commitRename}
              autoFocus
              maxLength={80}
              returnKeyType="done"
              inputAccessoryViewID={
                Platform.OS === "ios" ? ACCESSORY_ID : undefined
              }
              className="border border-brand rounded-md px-2 py-1 text-sm font-medium text-foreground"
            />
          ) : (
            <Text
              className="text-sm font-semibold text-foreground"
              numberOfLines={1}
            >
              {item.name}
            </Text>
          )}
          <Text className="text-xs text-muted-foreground mt-0.5">
            {item.generationCount}{" "}
            {item.generationCount === 1 ? "generation" : "generations"}
            {" · "}
            {timeAgo(item.created_at)}
            {item.creatorLabel ? ` · ${item.creatorLabel}` : ""}
          </Text>
        </View>
        {!isRenaming ? (
          <Pressable
            onPress={() => startRename(item)}
            hitSlop={8}
            className="self-center px-2 py-1"
          >
            <Text className="text-xs font-medium text-brand">Rename</Text>
          </Pressable>
        ) : null}
      </Pressable>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
        <View className="flex-row items-center justify-between px-5 py-3 border-b border-border">
          <Pressable
            onPress={onClose}
            hitSlop={12}
            className="px-2 py-1 -ml-2"
          >
            <Text className="text-base text-muted-foreground">Done</Text>
          </Pressable>
          <Text className="text-lg font-bold text-foreground">Projects</Text>
          <Pressable
            onPress={() => {
              onNewProject();
              onClose();
            }}
            hitSlop={12}
            className="px-2 py-1 -mr-2"
          >
            <Text className="text-base font-semibold text-brand">+ New</Text>
          </Pressable>
        </View>

        {isLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator color="#5558FF" />
          </View>
        ) : isError ? (
          <View className="flex-1 items-center justify-center px-6">
            <Text className="text-base text-foreground mb-2">
              Couldn&apos;t load projects.
            </Text>
            <Pressable
              onPress={() => refetch()}
              className="px-4 py-2 rounded-lg bg-brand active:opacity-90"
            >
              <Text className="text-brand-foreground font-semibold">Retry</Text>
            </Pressable>
          </View>
        ) : !projects?.length ? (
          <View className="flex-1 items-center justify-center px-8">
            <Text className="text-base text-foreground mb-1">
              No projects yet
            </Text>
            <Text className="text-sm text-muted-foreground text-center">
              Generate your first transformation and it&apos;ll show up here.
            </Text>
          </View>
        ) : (
          <FlatList
            data={projects}
            keyExtractor={(p) => p.id}
            renderItem={renderItem}
            ListFooterComponent={
              <Text className="px-4 py-3 text-xs text-muted-foreground text-center">
                Long-press a project to delete · pull down to dismiss
              </Text>
            }
          />
        )}

        {Platform.OS === "ios" ? (
          <InputAccessoryView nativeID={ACCESSORY_ID}>
            <View className="flex-row justify-end px-4 py-2 bg-muted border-t border-border">
              <Pressable onPress={() => Keyboard.dismiss()}>
                <Text className="text-base font-semibold text-brand">Done</Text>
              </Pressable>
            </View>
          </InputAccessoryView>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}
