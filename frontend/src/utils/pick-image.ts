import { Platform } from "react-native";

/**
 * Cross-platform image picker returning a base64 data URL (or null on cancel).
 * - Web: uses <input type="file"> + FileReader, resized to max 1024px via canvas.
 * - Native: uses expo-image-picker (base64 requested at pick time).
 */
export async function pickImageAsBase64(): Promise<string | null> {
  if (Platform.OS === "web" && typeof document !== "undefined") {
    return await pickWeb();
  }
  return await pickNative();
}

async function pickWeb(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = async () => {
      const file = input.files && input.files[0];
      if (!file) return resolve(null);
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const dataUrl = reader.result as string;
          const resized = await resizeDataUrl(dataUrl, 1024, 0.85);
          resolve(resized || dataUrl);
        } catch {
          resolve(reader.result as string);
        }
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    };
    input.click();
  });
}

function resizeDataUrl(dataUrl: string, maxSize: number, quality: number): Promise<string | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      const ratio = Math.min(1, maxSize / Math.max(width, height));
      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return resolve(null);
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

async function pickNative(): Promise<string | null> {
  try {
    // Lazy import so web bundle stays small
    const ImagePicker = await import("expo-image-picker");
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm.status !== "granted") return null;
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
      base64: true,
    });
    if (res.canceled || !res.assets?.length) return null;
    const a = res.assets[0];
    if (a.base64) return `data:image/jpeg;base64,${a.base64}`;
    return a.uri;
  } catch {
    return null;
  }
}
