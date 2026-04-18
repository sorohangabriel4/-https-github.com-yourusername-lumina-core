// 🔍 Media Lightbox — full-screen image/video viewer with pinch-zoom,
//   pan, double-tap-to-zoom, and swipe-down-to-dismiss.
//   Uses libs already in the project: reanimated, gesture-handler, expo-av.

import React, { useCallback, useEffect } from "react";
import {
  Dimensions,
  Modal,
  StyleSheet,
  TouchableOpacity,
  View,
  Text,
  StatusBar,
  Platform,
} from "react-native";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  runOnJS,
  interpolate,
  Extrapolation,
} from "react-native-reanimated";
import { Video, ResizeMode } from "expo-av";

const { width: SW, height: SH } = Dimensions.get("window");

export type LightboxMedia = {
  type: "image" | "video";
  uri: string;
  mimeType?: string;
  caption?: string;
};

type Props = {
  visible: boolean;
  media: LightboxMedia | null;
  onClose: () => void;
};

const SPRING = { damping: 22, stiffness: 220, mass: 0.7 };

export default function MediaLightbox({ visible, media, onClose }: Props) {
  const scale       = useSharedValue(1);
  const savedScale  = useSharedValue(1);
  const tx          = useSharedValue(0);
  const ty          = useSharedValue(0);
  const savedTx     = useSharedValue(0);
  const savedTy     = useSharedValue(0);
  const dismissY    = useSharedValue(0);
  const overlay     = useSharedValue(0);

  const reset = useCallback(() => {
    scale.value      = withSpring(1, SPRING);
    savedScale.value = 1;
    tx.value         = withSpring(0, SPRING);
    ty.value         = withSpring(0, SPRING);
    savedTx.value    = 0;
    savedTy.value    = 0;
    dismissY.value   = withTiming(0, { duration: 180 });
  }, [scale, savedScale, tx, ty, savedTx, savedTy, dismissY]);

  useEffect(() => {
    if (visible) {
      overlay.value = withTiming(1, { duration: 220 });
      reset();
    } else {
      overlay.value = withTiming(0, { duration: 160 });
    }
  }, [visible, overlay, reset]);

  const pinch = Gesture.Pinch()
    .onStart(() => {
      savedScale.value = scale.value;
    })
    .onUpdate((e) => {
      const next = Math.max(1, Math.min(6, savedScale.value * e.scale));
      scale.value = next;
    })
    .onEnd(() => {
      if (scale.value < 1.05) {
        scale.value = withSpring(1, SPRING);
        tx.value    = withSpring(0, SPRING);
        ty.value    = withSpring(0, SPRING);
        savedScale.value = 1;
        savedTx.value = 0;
        savedTy.value = 0;
      } else {
        savedScale.value = scale.value;
      }
    });

  const pan = Gesture.Pan()
    .averageTouches(true)
    .onStart(() => {
      savedTx.value = tx.value;
      savedTy.value = ty.value;
    })
    .onUpdate((e) => {
      if (scale.value > 1.01) {
        const maxX = (SW * (scale.value - 1)) / 2;
        const maxY = (SH * (scale.value - 1)) / 2;
        tx.value = Math.max(-maxX, Math.min(maxX, savedTx.value + e.translationX));
        ty.value = Math.max(-maxY, Math.min(maxY, savedTy.value + e.translationY));
      } else {
        dismissY.value = Math.max(0, e.translationY);
        overlay.value  = interpolate(
          dismissY.value,
          [0, SH * 0.4],
          [1, 0.2],
          Extrapolation.CLAMP
        );
      }
    })
    .onEnd((e) => {
      if (scale.value <= 1.01) {
        if (e.translationY > SH * 0.22 || e.velocityY > 900) {
          overlay.value  = withTiming(0, { duration: 180 });
          dismissY.value = withTiming(SH, { duration: 220 }, () => {
            runOnJS(onClose)();
          });
        } else {
          dismissY.value = withSpring(0, SPRING);
          overlay.value  = withTiming(1, { duration: 180 });
        }
      }
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .maxDuration(260)
    .onEnd((e) => {
      if (scale.value > 1.05) {
        scale.value      = withSpring(1, SPRING);
        tx.value         = withSpring(0, SPRING);
        ty.value         = withSpring(0, SPRING);
        savedScale.value = 1;
        savedTx.value    = 0;
        savedTy.value    = 0;
      } else {
        const targetScale = 2.5;
        const offsetX = (SW / 2 - e.x) * (targetScale - 1);
        const offsetY = (SH / 2 - e.y) * (targetScale - 1);
        scale.value      = withSpring(targetScale, SPRING);
        tx.value         = withSpring(offsetX, SPRING);
        ty.value         = withSpring(offsetY, SPRING);
        savedScale.value = targetScale;
        savedTx.value    = offsetX;
        savedTy.value    = offsetY;
      }
    });

  const composed = Gesture.Simultaneous(pan, pinch, doubleTap);

  const mediaStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: tx.value },
      { translateY: ty.value + dismissY.value },
      { scale: scale.value },
    ],
  }));

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: overlay.value,
  }));

  if (!media) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <StatusBar hidden />
      <GestureHandlerRootView style={styles.root}>
        <Animated.View style={[styles.backdrop, backdropStyle]} />

        <GestureDetector gesture={composed}>
          <Animated.View style={styles.container}>
            {media.type === "image" ? (
              <Animated.Image
                source={{ uri: media.uri }}
                style={[styles.media, mediaStyle]}
                resizeMode="contain"
                fadeDuration={0}
              />
            ) : (
              <Animated.View style={[styles.media, mediaStyle]}>
                <Video
                  source={{ uri: media.uri }}
                  style={StyleSheet.absoluteFill}
                  resizeMode={ResizeMode.CONTAIN}
                  useNativeControls
                  shouldPlay
                  isLooping={false}
                />
              </Animated.View>
            )}
          </Animated.View>
        </GestureDetector>

        <TouchableOpacity
          style={styles.closeBtn}
          onPress={onClose}
          hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
          testID="lightbox-close"
        >
          <Text style={styles.closeText}>✕</Text>
        </TouchableOpacity>

        {!!media.caption && (
          <View style={styles.captionWrap} pointerEvents="none">
            <Text style={styles.captionText} numberOfLines={3}>
              {media.caption}
            </Text>
          </View>
        )}
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#000",
  },
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  media: {
    width: SW,
    height: SH,
  },
  closeBtn: {
    position: "absolute",
    top: Platform.select({ ios: 54, android: 24, default: 24 }),
    right: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
  },
  closeText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "600",
  },
  captionWrap: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: Platform.select({ ios: 38, android: 24, default: 24 }),
  },
  captionText: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
    textShadowColor: "rgba(0,0,0,0.8)",
    textShadowRadius: 4,
  },
});
