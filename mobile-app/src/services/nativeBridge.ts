import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

export function isNativeMobile(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export async function hideSplashSafe(): Promise<void> {
  if (!isNativeMobile()) return;
  try {
    await SplashScreen.hide();
  } catch {
    // ignore on unsupported platforms
  }
}

export async function triggerHaptic(kind: 'light' | 'medium' | 'success'): Promise<void> {
  if (isNativeMobile()) {
    try {
      if (kind === 'success') {
        await Haptics.notification({ type: NotificationType.Success });
      } else {
        await Haptics.impact({ style: kind === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light });
      }
      return;
    } catch {
      // fall through
    }
  }
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(kind === 'medium' ? 18 : 10);
  }
}

export async function syncNativeStatusBar(isDark: boolean, bgHex: string): Promise<void> {
  const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (themeMeta) themeMeta.content = bgHex;

  if (!isNativeMobile()) return;
  try {
    // In Capacitor StatusBar: Style.Light means dark icons on light background (on Android/iOS);
    // Style.Dark means light icons on dark background.
    await StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light });
    if (Capacitor.getPlatform() === 'android') {
      await StatusBar.setBackgroundColor({ color: bgHex });
    }
  } catch {
    // ignore
  }
}

/**
 * Captures a real garment photo using native Android/iOS camera via Capacitor Camera plugin.
 * Returns a data URL or null if cancelled / running on Web (where web fallback UI is used).
 */
export async function captureNativeCameraPhoto(): Promise<string | null> {
  if (!isNativeMobile()) return null;
  const photo = await Camera.getPhoto({
    source: CameraSource.Camera,
    resultType: CameraResultType.DataUrl,
    quality: 88,
    width: 1400,
    correctOrientation: true,
    allowEditing: false
  });
  return photo.dataUrl ?? null;
}

/**
 * Picks up to 9 photos from native Android/iOS photo library.
 * Returns array of data URLs, or null when running on Web (use <input type="file"> fallback).
 */
export async function pickNativeGalleryPhotos(limit = 9): Promise<string[] | null> {
  if (!isNativeMobile()) return null;
  const result = await Camera.pickImages({
    quality: 86,
    width: 1400,
    limit,
    correctOrientation: true
  });
  const dataUrls: string[] = [];
  for (const item of result.photos.slice(0, limit)) {
    if (item.webPath) {
      const resp = await fetch(item.webPath);
      const blob = await resp.blob();
      const dataUrl = await blobToDataUrl(blob);
      dataUrls.push(dataUrl);
    }
  }
  return dataUrls;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Failed to read image blob'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Registers Android hardware Back button handler.
 * Handler should return true if it handled navigation internally, false to allow OS exit.
 */
export function registerBackButtonHandler(onBack: () => boolean): void {
  if (!isNativeMobile()) return;
  void App.addListener('backButton', () => {
    const handled = onBack();
    if (!handled) {
      void App.exitApp();
    }
  });
}

/**
 * Exports a JSON backup file via native Android Share sheet (Filesystem + Share)
 * or standard browser download when running as Web/PWA.
 */
export async function exportJsonFile(filename: string, content: string): Promise<void> {
  if (isNativeMobile()) {
    const written = await Filesystem.writeFile({
      path: filename,
      data: content,
      directory: Directory.Cache,
      encoding: Encoding.UTF8
    });
    await Share.share({
      title: 'ARMOIR 简橱数据备份',
      text: 'ARMOIR 简橱本地衣橱完整备份（含衣物档案、格局与照片）',
      url: written.uri,
      dialogTitle: '保存或分享衣橱备份'
    });
    return;
  }

  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
