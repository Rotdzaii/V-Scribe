    // Logo preview
const logoInput = document.getElementById('logoInput');
const logoImage = document.getElementById('logoImage');

logoInput.addEventListener('change', function(event) {
  const file = event.target.files[0];
  if (file) {
    const reader = new FileReader();
    reader.onload = function(e) {
      logoImage.src = e.target.result;
    };
    reader.readAsDataURL(file);
  }
});

// (tạm thời placeholder) xử lý nút upload file ghi âm
document.getElementById('uploadBtn').addEventListener('click', () => {
  const audioInput = document.getElementById('audioInput');
  if (audioInput.files.length === 0) {
    alert("Vui lòng chọn file ghi âm trước!");
  } else {
    alert(`Đã chọn file: ${audioInput.files[0].name}`);
  }
});
