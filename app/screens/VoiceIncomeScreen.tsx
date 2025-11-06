import AsyncStorage from "@react-native-async-storage/async-storage";
import { Audio } from "expo-av";
import * as DocumentPicker from "expo-document-picker";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Image,
  Modal,
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
// Effect C (Glow pulse) on hover for web

export default function VoiceIncomeScreen() {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const webFileInputRef = useRef<HTMLInputElement | null>(null);
  const router = useRouter();
  const webDropMeasureRef = useRef<HTMLDivElement | null>(null);

  const [isUploadModalVisible, setUploadModalVisible] = useState(false);
  // Hover state + glow pulse
  const uploadHover = useRef(new Animated.Value(0)).current; // 0..1
  const recordHover = useRef(new Animated.Value(0)).current; // 0..1
  const uploadScale = useRef(new Animated.Value(1)).current;
  const recordScale = useRef(new Animated.Value(1)).current;
  const uploadGlow = useRef(new Animated.Value(0)).current; // 0..1
  const recordGlow = useRef(new Animated.Value(0)).current; // 0..1
  const uploadPulseRef = useRef<Animated.CompositeAnimation | null>(null);
  const recordPulseRef = useRef<Animated.CompositeAnimation | null>(null);
  const [userName, setUserName] = useState("");
  const [files, setFiles] = useState<Array<{ name: string; uri?: string; size?: number; type?: string }>>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [recordModalVisible, setRecordModalVisible] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const MAX_DURATION_MS = 5 * 60 * 1000; // 5 phút demo
  const barsCount = 24;
  const [bars, setBars] = useState<number[]>(Array.from({ length: barsCount }, () => 6));
  const timerRef = useRef<number | null>(null);
  // Web recording refs
  const webStreamRef = useRef<MediaStream | null>(null);
  const webRecorderRef = useRef<any | null>(null);
  const webChunksRef = useRef<BlobPart[]>([]);
  const webAudioCtxRef = useRef<AudioContext | null>(null);
  const webAnalyserRef = useRef<AnalyserNode | null>(null);
  const webDataArrayRef = useRef<Uint8Array | null>(null);
  const webSilenceMsRef = useRef(0);
  const [isPaused, setIsPaused] = useState(false);
  const pausedRef = useRef(false);
  useEffect(() => { pausedRef.current = isPaused; }, [isPaused]);

  // Drag state for Record Modal (header acts as handle)
  const pan = useRef(new Animated.ValueXY()).current;
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        // make current position the offset so subsequent moves are relative
        // @ts-ignore access private for convenience
        pan.setOffset({ x: (pan.x as any)._value || 0, y: (pan.y as any)._value || 0 });
      },
      onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
      onPanResponderRelease: () => {
        pan.flattenOffset();
      },
      onPanResponderTerminate: () => {
        pan.flattenOffset();
      },
    })
  ).current;

  // Accepted audio formats
  const allowedExtensions = ["mp3", "wav", "m4a", "webm"] as const;
  const isAcceptedFile = (f: File) => {
    const lower = f.name.toLowerCase();
    const dot = lower.lastIndexOf(".");
    const ext = dot >= 0 ? lower.slice(dot + 1) : "";
    const typeOk = (f as any).type ? String((f as any).type).startsWith("audio/") : false;
    const extOk = allowedExtensions.includes(ext as any);
    return typeOk || extOk;
  };
  const isAcceptedByNameOrUri = (nameOrUri?: string | null) => {
    if (!nameOrUri) return false;
    const lower = nameOrUri.toLowerCase();
    return allowedExtensions.some((ext) => lower.endsWith("." + ext));
  };

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 1000, // hiệu ứng trong 1 giây
      useNativeDriver: true,
    }).start();
  }, [fadeAnim]);


  const handleUpload = () => {
    // Open modal instead of immediate picker
    setUploadModalVisible(true);
  };

  // Hover handlers for Upload
  const onUploadEnter = () => {
    Animated.parallel([
      Animated.timing(uploadHover, { toValue: 1, duration: 160, useNativeDriver: false }),
      Animated.spring(uploadScale, { toValue: 1.03, friction: 6, tension: 150, useNativeDriver: true }),
    ]).start();
    if (!uploadPulseRef.current) {
      uploadGlow.setValue(0.2);
      uploadPulseRef.current = Animated.loop(
        Animated.sequence([
          Animated.timing(uploadGlow, { toValue: 1, duration: 700, useNativeDriver: false }),
          Animated.timing(uploadGlow, { toValue: 0.2, duration: 700, useNativeDriver: false }),
        ])
      );
      uploadPulseRef.current.start();
    }
  };
  const onUploadLeave = () => {
    Animated.parallel([
      Animated.timing(uploadHover, { toValue: 0, duration: 180, useNativeDriver: false }),
      Animated.spring(uploadScale, { toValue: 1, friction: 6, tension: 150, useNativeDriver: true }),
    ]).start();
    if (uploadPulseRef.current) {
      uploadPulseRef.current.stop();
      uploadPulseRef.current = null;
    }
    uploadGlow.setValue(0);
  };
  const onUploadMove = (_e: any) => {};

  // Hover handlers for Record
  const onRecordEnter = () => {
    Animated.parallel([
      Animated.timing(recordHover, { toValue: 1, duration: 160, useNativeDriver: false }),
      Animated.spring(recordScale, { toValue: 1.03, friction: 6, tension: 150, useNativeDriver: true }),
    ]).start();
    if (!recordPulseRef.current) {
      recordGlow.setValue(0.2);
      recordPulseRef.current = Animated.loop(
        Animated.sequence([
          Animated.timing(recordGlow, { toValue: 1, duration: 700, useNativeDriver: false }),
          Animated.timing(recordGlow, { toValue: 0.2, duration: 700, useNativeDriver: false }),
        ])
      );
      recordPulseRef.current.start();
    }
  };
  const onRecordLeave = () => {
    Animated.parallel([
      Animated.timing(recordHover, { toValue: 0, duration: 180, useNativeDriver: false }),
      Animated.spring(recordScale, { toValue: 1, friction: 6, tension: 150, useNativeDriver: true }),
    ]).start();
    if (recordPulseRef.current) {
      recordPulseRef.current.stop();
      recordPulseRef.current = null;
    }
    recordGlow.setValue(0);
  };
  const onRecordMove = (_e: any) => {};

  // Web: handle <input type="file"> change
  const handleWebFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = Array.from(e.target.files || []);
    if (!list.length) return;
    const accepted = list.filter(isAcceptedFile);
    const rejected = list.filter((f) => !isAcceptedFile(f));
    if (accepted.length) {
      const mapped = accepted.map((f) => ({ name: f.name, size: f.size, type: (f as any).type }));
      setFiles((prev) => [...prev, ...mapped]);
    }
    if (rejected.length) {
      Alert.alert(
        "Tệp không hợp lệ",
        `Chỉ chấp nhận: ${allowedExtensions.join(", ")}.\nBị từ chối: ${rejected.map((f) => f.name).join(", ")}`
      );
    }
  };

  // Web: drag & drop handlers via window (ổn định hơn trên RN Web)
  useEffect(() => {
    if (Platform.OS !== "web") return;

    const getRect = () => webDropMeasureRef.current?.getBoundingClientRect();
    const inside = (x: number, y: number) => {
      const r = getRect();
      if (!r) return false;
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    };

    const onDragOver = (e: DragEvent) => {
      if (inside(e.clientX, e.clientY)) {
        e.preventDefault();
        setIsDragging(true);
      } else if (isDragging) {
        setIsDragging(false);
      }
    };

    const onDrop = (e: DragEvent) => {
      if (!inside(e.clientX, e.clientY)) return;
      e.preventDefault();
      setIsDragging(false);
      const list = Array.from(e.dataTransfer?.files || []) as File[];
      if (!list.length) return;
      const accepted = list.filter(isAcceptedFile);
      const rejected = list.filter((f) => !isAcceptedFile(f));
      if (accepted.length) {
        const mapped = accepted.map((f) => ({ name: f.name, size: f.size, type: (f as any).type }));
        setFiles((prev) => [...prev, ...mapped]);
      }
      if (rejected.length) {
        Alert.alert(
          "Tệp không hợp lệ",
          `Chỉ chấp nhận: ${allowedExtensions.join(", ")}.\nBị từ chối: ${rejected.map((f) => f.name).join(", ")}`
        );
      }
    };

    const onDragLeaveWindow = () => {
      if (isDragging) setIsDragging(false);
    };

    window.addEventListener("dragover", onDragOver);
    window.addEventListener("drop", onDrop);
    window.addEventListener("dragleave", onDragLeaveWindow);
    return () => {
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("drop", onDrop);
      window.removeEventListener("dragleave", onDragLeaveWindow);
    };
  }, [isDragging]);

  // Native: pick files from DocumentPicker inside modal
  const pickFilesNative = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: "audio/*", multiple: true });
      if ((result as any).canceled) return;
      const assets = (result as any).assets as Array<{ uri?: string; name?: string }> | undefined;
      if (Array.isArray(assets) && assets.length) {
        const mapped = assets
          .map((a) => ({ name: a.name || a.uri?.split("/").pop() || "tệp không tên", uri: a.uri }))
          .filter((a) => isAcceptedByNameOrUri(a.name) || isAcceptedByNameOrUri(a.uri));
        if (mapped.length) setFiles((prev) => [...prev, ...mapped]);
        if (!mapped.length) Alert.alert("Tệp không hợp lệ", `Chỉ chấp nhận: ${allowedExtensions.join(", ")}`);
      } else {
        const uri = (result as any).uri as string | undefined;
        const name = (result as any).name ?? uri?.split("/").pop();
        if (uri && (isAcceptedByNameOrUri(name) || isAcceptedByNameOrUri(uri))) {
          setFiles((prev) => [...prev, { name: name || "tệp không tên", uri }]);
        } else if (uri) {
          Alert.alert("Tệp không hợp lệ", `Chỉ chấp nhận: ${allowedExtensions.join(", ")}`);
        }
      }
    } catch (err) {
      Alert.alert("Lỗi", String(err));
    }
  };

  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [isRecording, setIsRecording] = useState(false);

  const startRecording = async () => {
    try {
      if (Platform.OS === "web") {
        // Web fallback: MediaRecorder
        const navAny = navigator as any;
        if (!navAny.mediaDevices || !navAny.mediaDevices.getUserMedia) {
          Alert.alert("Không hỗ trợ", "Trình duyệt không hỗ trợ thu âm (getUserMedia).");
          return;
        }
        const stream: MediaStream = await navAny.mediaDevices.getUserMedia({ audio: true });
        webStreamRef.current = stream;
        // Setup Web Audio analyser for silence detection
        try {
          const ctx = new (window as any).AudioContext();
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 2048;
          const bufferLength = analyser.frequencyBinCount;
          const dataArray = new Uint8Array(bufferLength);
          source.connect(analyser);
          webAudioCtxRef.current = ctx;
          webAnalyserRef.current = analyser;
          webDataArrayRef.current = dataArray;
          webSilenceMsRef.current = 0;
        } catch {}
        const mime = (window as any).MediaRecorder && (window as any).MediaRecorder.isTypeSupported?.("audio/webm")
          ? "audio/webm"
          : undefined;
        const mr: any = mime ? new (window as any).MediaRecorder(stream, { mimeType: mime }) : new (window as any).MediaRecorder(stream);
        webChunksRef.current = [];
        mr.ondataavailable = (e: any) => {
          if (e?.data?.size) webChunksRef.current.push(e.data);
        };
        mr.onstop = () => {
          // handled in stopRecording
        };
        webRecorderRef.current = mr;
        mr.start(200); // timeslice for ondataavailable
        setIsRecording(true);
        setElapsedMs(0);
        // modal đã mở từ trước
        if (timerRef.current) clearInterval(timerRef.current);
        timerRef.current = setInterval(() => {
          setElapsedMs((prev) => {
            if (pausedRef.current) return prev;
            const next = prev + 200;
            if (next >= MAX_DURATION_MS) {
              (async () => {
                await stopRecording();
              })();
            }
            // Silence detection (demo): nếu biên độ thấp liên tục > 2s thì dừng
            try {
              const analyser = webAnalyserRef.current;
              if (analyser) {
                const tmp = new Uint8Array(analyser.frequencyBinCount as number);
                analyser.getByteTimeDomainData(tmp);
                // Tính biên độ chuẩn hóa [0..1] từ sóng time-domain
                let maxDev = 0;
                for (let i = 0; i < tmp.length; i++) {
                  const v = (tmp[i] - 128) / 128; // -1..1
                  const a = Math.abs(v);
                  if (a > maxDev) maxDev = a;
                }
                const threshold = 0.015; // ngưỡng yên lặng
                if (maxDev < threshold && next > 1000) {
                  webSilenceMsRef.current += 200;
                  if (webSilenceMsRef.current >= 2000) {
                    (async () => { await stopRecording(); })();
                  }
                } else {
                  webSilenceMsRef.current = 0;
                }
              }
            } catch {}
            setBars((old) => old.map(() => 4 + Math.floor(Math.random() * 24)));
            return next;
          });
        }, 200) as unknown as number;
        return;
      }

      const permission = await Audio.requestPermissionsAsync();
      if (permission.status !== "granted") {
        Alert.alert("Quyền bị từ chối", "Ứng dụng cần quyền truy cập microphone để thu âm.");
        return;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      const rec = new Audio.Recording();
      // Some expo-av versions don't export RECORDING_OPTIONS_PRESET_HIGH_QUALITY.
      // Use an empty options object (defaults) and cast to any to satisfy TS.
      await rec.prepareToRecordAsync({} as any);
      await rec.startAsync();
      setRecording(rec);
      setIsRecording(true);
      setElapsedMs(0);
      // modal đã mở từ trước
  if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        setElapsedMs((prev) => {
          if (pausedRef.current) return prev;
          const next = prev + 200;
          if (next >= MAX_DURATION_MS) {
            // tự dừng khi đạt max thời lượng
            (async () => {
              await stopRecording();
            })();
          }
          // cập nhật waveform đơn giản
          setBars((old) => old.map(() => 4 + Math.floor(Math.random() * 24)));
          return next;
        });
      }, 200) as unknown as number;
    } catch (err) {
      console.error("startRecording error", err);
      Alert.alert("Lỗi", "Không thể bắt đầu thu âm: " + String(err));
    }
  };

  const stopRecording = async () => {
    try {
      let uri: string | undefined;
      if (Platform.OS === "web") {
        // Stop MediaRecorder
        const mr = webRecorderRef.current;
        if (!mr) return;
        await new Promise<void>((resolve) => {
          mr.onstop = () => resolve();
          mr.stop();
        });
        // Build blob
        const blob = new Blob(webChunksRef.current, { type: "audio/webm" });
        uri = URL.createObjectURL(blob);
        // Cleanup stream
        webStreamRef.current?.getTracks().forEach((t) => t.stop());
        webStreamRef.current = null;
        webRecorderRef.current = null;
        webChunksRef.current = [];
        setIsRecording(false);
      } else {
        if (!recording) return;
        await recording.stopAndUnloadAsync();
        uri = recording.getURI() || undefined;
        setIsRecording(false);
        setRecording(null);
      }
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      // Cleanup web audio context
      if (webAudioCtxRef.current) {
        try { await webAudioCtxRef.current.close(); } catch {}
        webAudioCtxRef.current = null;
        webAnalyserRef.current = null;
        webDataArrayRef.current = null;
      }
      setIsPaused(false);
      console.log("Recording saved at", uri);
      // Lưu trực tiếp vào lịch sử và mở log
      const now = Date.now();
      const nice = (n: number) => String(Math.floor(n)).padStart(2, "0");
      const mm = nice(Math.floor(elapsedMs / 60000));
      const ss = nice(Math.floor((elapsedMs % 60000) / 1000));
      const durationStr = `${mm}:${ss}`;
      const ext = Platform.OS === "web" ? "webm" : "m4a";
      const fileName = `Recording_${new Date(now).toISOString().replace(/[:.]/g, "-").slice(0, 19)}.${ext}`;
      try {
        const raw = await AsyncStorage.getItem("vscribe.history");
        const current = raw ? JSON.parse(raw) : [];
        const item = {
          id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
          name: fileName,
          uri: uri || undefined,
          user: userName || undefined,
          createdAt: now,
          duration: durationStr,
          status: "Recorded",
        };
        await AsyncStorage.setItem("vscribe.history", JSON.stringify([item, ...current]));
      } catch (e) {
        console.warn("Save history failed", e);
      }
      setRecordModalVisible(false);
      router.push("/log");
    } catch (err) {
      console.error("stopRecording error", err);
      Alert.alert("Lỗi", "Không thể dừng thu âm: " + String(err));
    }
  };

  // Pause / Resume / Restart / Exit (back icon)
  const pauseRecording = async () => {
    try {
      if (!isRecording || isPaused) return;
      if (Platform.OS === "web") {
        const mr = webRecorderRef.current;
        if (mr && mr.state === "recording" && mr.pause) mr.pause();
      } else if (recording) {
        await recording.pauseAsync();
      }
      setIsPaused(true);
    } catch (e) {
      Alert.alert("Lỗi", "Không thể tạm ngưng: " + String(e));
    }
  };

  const resumeRecording = async () => {
    try {
      if (!isRecording || !isPaused) return;
      if (Platform.OS === "web") {
        const mr = webRecorderRef.current;
        if (mr && mr.state === "paused" && mr.resume) mr.resume();
      } else if (recording) {
        // expo-av không có resumeAsync riêng; startAsync sẽ tiếp tục sau pause
        await recording.startAsync();
      }
      setIsPaused(false);
    } catch (e) {
      Alert.alert("Lỗi", "Không thể tiếp tục: " + String(e));
    }
  };

  const restartRecording = async () => {
    try {
      // dừng mà không lưu, sau đó bắt đầu mới
      if (Platform.OS === "web") {
        const mr = webRecorderRef.current;
        if (mr && (mr.state === "paused" || mr.state === "recording")) {
          await new Promise<void>((resolve) => {
            mr.onstop = () => resolve();
            mr.stop();
          });
        }
        webStreamRef.current?.getTracks().forEach((t) => t.stop());
        webStreamRef.current = null;
        webRecorderRef.current = null;
        webChunksRef.current = [];
      } else if (recording) {
        try { await recording.stopAndUnloadAsync(); } catch {}
        setRecording(null);
      }
      if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
      if (webAudioCtxRef.current) { try { await webAudioCtxRef.current.close(); } catch {}; webAudioCtxRef.current = null; webAnalyserRef.current = null; webDataArrayRef.current = null; }
      setElapsedMs(0); setIsPaused(false); setIsRecording(false);
      await startRecording();
    } catch (e) {
      Alert.alert("Lỗi", "Không thể thu lại từ đầu: " + String(e));
    }
  };

  const exitRecordModal = async () => {
    if (isRecording) {
      Alert.alert("Thoát", "Bạn có muốn hủy bản ghi hiện tại?", [
        { text: "Hủy", style: "cancel" },
        {
          text: "Đồng ý",
          style: "destructive",
          onPress: async () => {
            try {
              // Dừng mà không lưu
              if (Platform.OS === "web") {
                const mr = webRecorderRef.current;
                if (mr && (mr.state === "paused" || mr.state === "recording")) {
                  mr.stop();
                }
                webStreamRef.current?.getTracks().forEach((t) => t.stop());
                webStreamRef.current = null; webRecorderRef.current = null; webChunksRef.current = [];
              } else if (recording) {
                try { await recording.stopAndUnloadAsync(); } catch {}
                setRecording(null);
              }
              if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
              setIsRecording(false); setIsPaused(false); setElapsedMs(0);
              setRecordModalVisible(false);
            } catch {}
          },
        },
      ]);
    } else {
      setRecordModalVisible(false);
    }
  };

  const handleRecord = async () => {
    // mở modal, người dùng bấm Start bên trong để bắt đầu ghi
    setRecordModalVisible(true);
  };

  // cleanup recording on unmount
  useEffect(() => {
    return () => {
      if (recording) {
        (async () => {
          try {
            await recording.stopAndUnloadAsync();
          } catch (e) {
            // ignore
          }
        })();
      }
    };
  }, [recording]);

  return (
    <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
      <Image
        source={require("../../assets/images/logo.png")}
        style={styles.logo}
        resizeMode="contain"
      />
      <Text style={styles.title}>V-Scribe</Text>

      <Animated.View
        // @ts-ignore web-only events
        onMouseEnter={onUploadEnter}
        // @ts-ignore web-only events
        onMouseLeave={onUploadLeave}
        // @ts-ignore web-only events
        onMouseMove={onUploadMove}
        style={[
          styles.buttonWrapper,
          {
            transform: [{ scale: uploadScale }],
            // Glow pulse via shadow and border
            shadowColor: "#54a0ff",
            shadowOpacity: uploadGlow.interpolate({ inputRange: [0, 1], outputRange: [0, 0.55] }) as any,
            shadowRadius: uploadGlow.interpolate({ inputRange: [0, 1], outputRange: [6, 16] }) as any,
            shadowOffset: { width: 0, height: 6 },
            marginBottom: 20,
          },
        ]}
      >
        {/* Inner button */}
        <View style={styles.uploadButton}>
          <TouchableOpacity style={{ width: "100%", alignItems: "center" }} onPress={handleUpload}>
            <Text style={styles.uploadText}>📂 Upload File</Text>
          </TouchableOpacity>
        </View>
        {/* Inset border overlay inside padding */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.insetRing,
            {
              opacity: uploadHover,
              borderColor: "#54a0ff",
            },
          ]}
        />
      </Animated.View>

      <Animated.View
        // @ts-ignore web-only events
        onMouseEnter={onRecordEnter}
        // @ts-ignore web-only events
        onMouseLeave={onRecordLeave}
        // @ts-ignore web-only events
        onMouseMove={onRecordMove}
        style={[
          styles.buttonWrapper,
          {
            transform: [{ scale: recordScale }],
            shadowColor: "#54a0ff",
            shadowOpacity: recordGlow.interpolate({ inputRange: [0, 1], outputRange: [0, 0.55] }) as any,
            shadowRadius: recordGlow.interpolate({ inputRange: [0, 1], outputRange: [6, 16] }) as any,
            shadowOffset: { width: 0, height: 6 },
          },
        ]}
      >
        {/* Inner button */}
        <View style={styles.recordButton}>
          <TouchableOpacity style={{ width: "100%", alignItems: "center" }} onPress={handleRecord}>
            <Text style={styles.recordText}>{isRecording ? "⏹️ Dừng ghi âm" : "🎙️ Ghi âm"}</Text>
          </TouchableOpacity>
        </View>
        {/* Inset border overlay inside padding */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.insetRing,
            {
              opacity: recordHover,
              borderColor: "#54a0ff",
            },
          ]}
        />
      </Animated.View>

      {/* Upload Modal */}
      <Modal
        visible={isUploadModalVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setUploadModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            {/* Header */}
            <View style={{ flexDirection: "row", alignItems: "center", marginBottom: 16 }}>
              <Image source={require("../../assets/images/logo.png")} style={{ width: 36, height: 36, borderRadius: 8, marginRight: 10 }} />
              <Text style={{ fontSize: 20, fontWeight: "700" }}>V-Scribe</Text>
            </View>

            {/* Username */}
            <Text style={{ fontSize: 16, marginBottom: 6 }}>User name:</Text>
            <TextInput
              placeholder="Nhập tên người dùng"
              value={userName}
              onChangeText={setUserName}
              style={styles.input}
            />

            {/* Drop zone / picker */}
            <View style={[styles.dropZone, isDragging && styles.dropZoneActive]}>
              {Platform.OS === "web" && (
                <div
                  ref={webDropMeasureRef}
                  style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, pointerEvents: "none" }}
                />
              )}
              <Text style={{ color: "#888", fontSize: 18 }}>Drag and drop files here!</Text>
              {Platform.OS === "web" ? (
                <>
                  <TouchableOpacity
                    style={[styles.smallButton, { marginTop: 12 }]}
                    onPress={() => webFileInputRef.current?.click()}
                  >
                    <Text>Chọn tệp…</Text>
                  </TouchableOpacity>
                  {/* Hidden file input for web */}
                  <input
                    ref={webFileInputRef}
                    type="file"
                    multiple
                    accept="audio/*,.m4a,.webm,.mp3,.wav"
                    style={{ display: "none" }}
                    onChange={handleWebFileChange}
                  />
                </>
              ) : (
                <TouchableOpacity style={[styles.smallButton, { marginTop: 12 }]} onPress={pickFilesNative}>
                  <Text>Chọn tệp…</Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Selected files list (simple) */}
            {files.length > 0 && (
              <View style={{ marginTop: 12 }}>
                {files.slice(-3).map((f, idx) => (
                  <Text key={idx} style={{ color: "#333" }}>• {f.name}</Text>
                ))}
                {files.length > 3 && <Text style={{ color: "#666" }}>+ {files.length - 3} tệp khác…</Text>}
              </View>
            )}

            {/* Footer buttons */}
            <View style={{ flexDirection: "row", justifyContent: "center", marginTop: 24 }}>
              <TouchableOpacity
                style={styles.saveButton}
                onPress={() => {
                  (async () => {
                    try {
                      const now = Date.now();
                      const raw = await AsyncStorage.getItem("vscribe.history");
                      const current = raw ? JSON.parse(raw) : [];
                      const additions = files.map((f) => ({
                        id: `${now}-${f.name}-${Math.random().toString(36).slice(2, 8)}`,
                        name: f.name,
                        uri: f.uri,
                        size: f.size,
                        type: f.type,
                        user: userName || undefined,
                        createdAt: now,
                        status: "Imported",
                      }));
                      const updated = [...additions, ...current];
                      await AsyncStorage.setItem("vscribe.history", JSON.stringify(updated));
                      setUploadModalVisible(false);
                      setFiles([]);
                      router.push("/log");
                    } catch (e) {
                      Alert.alert("Lỗi", "Không thể lưu lịch sử tệp: " + String(e));
                    }
                  })();
                }}
              >
                <Text style={{ fontSize: 18 }}>💾 Save File</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity onPress={() => setUploadModalVisible(false)} style={{ position: "absolute", top: 10, right: 10, padding: 8 }}>
              <Text style={{ fontSize: 18 }}>✖</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Record Modal */}
      <Modal
        visible={recordModalVisible}
        animationType="fade"
        transparent
        onRequestClose={() => {
          // cho phép đóng nếu không đang thu
          if (!isRecording) setRecordModalVisible(false);
        }}
      >
        <View style={styles.modalBackdrop}>
          <Animated.View style={[styles.recordCard, { transform: pan.getTranslateTransform() }]}>
            {/* Header với logo back */}
            <View
              style={{ flexDirection: "row", alignItems: "center", marginBottom: 16, paddingBottom: 4 }}
              // drag handle on header only
              {...panResponder.panHandlers}
            >
              <TouchableOpacity onPress={exitRecordModal} style={{ cursor: Platform.OS === "web" ? "pointer" : undefined } as any}>
                <Image source={require("../../assets/images/logo.png")} style={{ width: 36, height: 36, borderRadius: 8, marginRight: 10 }} />
              </TouchableOpacity>
              <Text style={{ fontSize: 20, fontWeight: "700" }}>V-Scribe</Text>
              {Platform.OS === "web" && (
                <View style={{ marginLeft: 8 }}>
                  <Text style={{ color: "#666", fontSize: 12 }}>(kéo để di chuyển)</Text>
                </View>
              )}
            </View>

            {/* Username */}
            <Text style={{ fontSize: 16, marginBottom: 6 }}>User name:</Text>
            <TextInput
              placeholder="Nhập tên người dùng"
              value={userName}
              onChangeText={setUserName}
              style={styles.input}
            />

            {/* Waveform panel */}
            <View style={styles.wavePanel}>
              {/* 1 bộ đếm thời gian duy nhất */}
              <View style={{ position: "absolute", top: 8 }}>
                <Text style={{ fontSize: 16, fontWeight: "600" }}>{formatTime(elapsedMs)}</Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 6 }}>
                {bars.map((h, i) => (
                  <View key={i} style={{ width: 10, height: Math.max(6, h * 3), backgroundColor: "#111", borderRadius: 4 }} />
                ))}
              </View>
            </View>

            {/* Controls: Start (center) -> Stop (center after started); Restart on right (dim until started) */}
            <View style={{ flexDirection: "row", alignItems: "center", marginTop: 12 }}>
              <View style={{ flex: 1 }} />
              {/* Center main control keeps position */}
              {!isRecording ? (
                <TouchableOpacity onPress={startRecording} style={styles.controlBtn} accessibilityLabel="Start Recording">
                  <Text style={{ fontSize: 18 }}>▶</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity onPress={stopRecording} style={styles.controlBtn} accessibilityLabel="Stop Recording">
                  <Text style={{ fontSize: 18 }}>⏹</Text>
                </TouchableOpacity>
              )}
              <View style={{ flex: 1, alignItems: "flex-start", marginLeft: 12 }}>
                <TouchableOpacity
                  onPress={restartRecording}
                  disabled={!isRecording}
                  style={[styles.controlBtn, !isRecording && styles.controlBtnDisabled]}
                  accessibilityLabel="Restart Recording"
                >
                  <Text style={{ fontSize: 18, opacity: !isRecording ? 0.4 : 1 }}>↻</Text>
                </TouchableOpacity>
              </View>
            </View>

            {!isRecording && (
              <TouchableOpacity onPress={() => setRecordModalVisible(false)} style={{ position: "absolute", top: 10, right: 10, padding: 8 }}>
                <Text style={{ fontSize: 18 }}>✖</Text>
              </TouchableOpacity>
            )}
          </Animated.View>
        </View>
      </Modal>
    </Animated.View>
  );
}

function formatTime(ms: number) {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m)}:${String(s).padStart(2, "0")}`;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  logo: {
    width: 255,
    height: 255,
    borderRadius: 20,
    marginBottom: 10,
    backgroundColor: "#f2f2f2",
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 40,
  },
  uploadButton: {
    backgroundColor: "#fff",
    borderWidth: 0,
    borderColor: "#000",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 40,
    width: 260,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  },
  uploadText: {
    fontSize: 18,
    fontWeight: "500",
  },
  recordButton: {
    backgroundColor: "#fff",
    borderWidth: 0,
    borderColor: "#000",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 40,
    width: 260,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  },
  recordText: {
    fontSize: 18,
    fontWeight: "500",
  },
  buttonWrapper: {
    position: "relative",
    width: 260,
    borderRadius: 12,
    overflow: "visible",
    alignItems: "center",
    justifyContent: "center",
  },
  insetRing: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 12,
    borderWidth: 2,
  },
  
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.25)",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  modalCard: {
    width: "90%",
    maxWidth: 720,
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    marginBottom: 14,
  },
  dropZone: {
    borderWidth: 2,
    borderColor: "#555",
    borderRadius: 14,
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 220,
    backgroundColor: "#fff",
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  dropZoneActive: {
    borderColor: "#111",
    backgroundColor: "#fafafa",
  },
  saveButton: {
    borderWidth: 1,
    borderColor: "#000",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 24,
  },
  smallButton: {
    borderWidth: 1,
    borderColor: "#aaa",
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: "#f8f8f8",
  },
  recordCard: {
    width: "90%",
    maxWidth: 720,
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  wavePanel: {
    borderWidth: 2,
    borderColor: "#555",
    borderRadius: 14,
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 220,
    backgroundColor: "#fff",
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  stopBtn: {
    borderWidth: 1,
    borderColor: "#000",
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 36,
    backgroundColor: "#fff",
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  controlBtn: {
    borderWidth: 1,
    borderColor: "#aaa",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: "#fff",
  },
  controlBtnDisabled: {
    opacity: 0.4,
  },
});
