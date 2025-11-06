# V‑Scribe

Ứng dụng đa nền tảng (web/iOS/Android) giúp nhập (upload) tệp âm thanh và ghi âm trực tiếp, xây dựng bằng Expo Router. Trên web có kéo‑thả; trên native dùng DocumentPicker; ghi âm hỗ trợ cả web và native; lịch sử thao tác hiển thị ở màn hình Log.

## ✨ Chức năng

- Màn hình chính (VoiceIncome)
   - Logo lớn, nút hành động tinh gọn với hiệu ứng hover (web)
   - Hai hành động chính có cùng kích cỡ: Upload File và Ghi âm

- Cửa sổ Upload (web + native)
   - Nhập tên người dùng cho mỗi lần lưu
   - Khu vực kéo‑thả trên web, kiểm tra định dạng (mp3, wav, m4a, webm)
   - Chọn tệp native qua `expo-document-picker`
   - Lưu sẽ thêm vào lịch sử (AsyncStorage) và điều hướng sang Log

- Cửa sổ Ghi âm (web + native)
   - Ghi âm thật: web dùng `MediaRecorder`, iOS/Android dùng `expo-av`
   - Tự động dừng: chặn theo tối đa thời lượng; demo dừng theo yên lặng trên web
   - Nút Start nằm giữa → khi đang thu, Start ẩn và thay bằng Stop đúng vị trí; Restart mờ cho đến khi bắt đầu thu
   - Modal có thể kéo (draggable), 1 bộ đếm thời gian, waveform mô phỏng trực quan
   - Khi Stop: lưu lịch sử rồi chuyển sang Log

- Màn hình Log
   - Đọc lịch sử từ AsyncStorage (`vscribe.history`)
   - Bảng danh sách đơn giản: tên, thời lượng, cập nhật, trạng thái
   - Có mục “recent sessions” mẫu và ô tìm kiếm (lọc cơ bản)

## 🗂️ Cấu trúc dự án (mục chính)

- `app/_layout.tsx` — cấu hình Stack của Expo Router
- `app/index.tsx` — tuyến gốc trỏ vào VoiceIncome
- `app/screens/VoiceIncomeScreen.tsx` — UI chính, chứa Upload & Record modals
- `app/log.tsx` — trang lịch sử

## 📦 Công nghệ sử dụng

- React Native + Expo (Router)
- Web audio: `MediaRecorder`, Web Audio API (AnalyserNode) để demo phát hiện yên lặng
- Native audio: `expo-av` (Recording)
- Nhập tệp: `expo-document-picker`
- Lưu cục bộ: `@react-native-async-storage/async-storage`

Các gói đã cài và dùng trực tiếp:

- expo-av
- @react-native-async-storage/async-storage
- expo-document-picker

Ghi chú: `expo-linear-gradient` từng thử cho hiệu ứng, hiện UI không còn phụ thuộc.

## 🚀 Chạy dự án

1) Cài phụ thuộc

```bash
npm install
```

2) Khởi động dev server

```bash
npx expo start
```

Sau đó có thể chọn:

- Nhấn `w` trong CLI để mở Web
- Nhấn `a` để mở Android emulator hoặc thiết bị thật
- Nhấn `i` để mở iOS simulator (trên macOS)

Nếu dùng custom dev client, hãy build một lần và chọn “development build” trong CLI.

## 🔐 Quyền truy cập

- Cần quyền Microphone khi ghi âm trên iOS/Android.
- Trên web, trình duyệt sẽ hỏi cấp quyền thông qua `getUserMedia`.

## 💾 Mô hình lưu trữ

- Lịch sử lưu trong `AsyncStorage` với key `vscribe.history`, gồm các trường: `id, name, uri, user, createdAt, duration, status`.
- Trên web, file ghi âm là Blob → object URL. Sau khi reload trang, object URL sẽ mất. Metadata còn, nhưng cần giải pháp lưu bền (IndexedDB hoặc upload server) để phát lại.
- Trên native, mặc định file nằm ở thư mục cache của app. Có thể bị hệ điều hành dọn dẹp. Hãy chuyển sang `FileSystem.documentDirectory` để bền vững hơn.

## 🧭 Hạn chế & hướng phát triển

- Web: URI ghi âm không bền sau reload.
   - Giải pháp nhanh: nút Download sau khi ghi.
   - Giải pháp bền: lưu Blob vào IndexedDB và tham chiếu bằng key.
- Native: di chuyển file từ cache sang Documents để đảm bảo bền vững.
- Thêm tính năng nghe thử (preview) trước khi Save (cả upload và record).
- Dùng bộ icon vector thống nhất thay cho emoji.
- Nâng cấp Log: phân trang, sắp xếp, xóa mục.

## 🧑‍💻 Ghi chú phát triển

- Modal ghi âm dùng một bộ đếm và waveform mô phỏng để thân thiện, hỗ trợ kéo thả vị trí.
- Hai nút Upload/Ghi âm có cùng bề rộng cố định và hiệu ứng glow/border khi hover (web).
- Start ở giữa ban đầu; khi bắt đầu ghi, Start ẩn và thay bằng Stop đúng vị trí; Restart bật sáng.

## 🏗️ Lệnh thường dùng

```bash
npm install          # cài phụ thuộc
npx expo start       # chạy Metro/dev server
npx expo run:android # build & cài dev client trên Android (nếu cần)
npx expo run:ios     # build & cài dev client trên iOS (chỉ macOS)
```

## 📄 Giấy phép

MIT — Nếu có LICENSE, vui lòng xem tập tin đó; mặc định repo này theo tinh thần MIT.
