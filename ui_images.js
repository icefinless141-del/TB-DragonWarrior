// ใส่ path รูปบนเซิร์ฟเวอร์ (นับจากโฟลเดอร์ที่มี stage_select.html)
// ไม่มีไฟล์หรือเว้นว่าง '' จะแสดงเป็นสีพื้นตามเดิม ระวังตัวพิมพ์เล็ก/ใหญ่ของชื่อไฟล์
window.UI_IMAGES = {
  pageBg:  'assets/ui/page_bg.webp',     // พื้นหลังนอกกรอบเกม (เห็นบนจอใหญ่)
  frameBg: 'assets/ui/frame_bg.webp',    // พื้นหลังในกรอบเกม
  tabStory: 'assets/ui/tab_story.webp',  // แถบ Story
  tabEvent: 'assets/ui/tab_event.webp',  // แถบ Event

  // การ์ด saga: เลขบท : รูป
  saga: {
    1: 'assets/ui/saga_1.webp',
    3: 'assets/ui/saga_3.webp'
  },

  // การ์ดด่าน: รูปกลางของแต่ละหมวด
  stageStory: 'assets/ui/stage_story.webp',
  stageEvent: 'assets/ui/stage_event.webp',
  // ถ้าบางด่านอยากใช้รูปเฉพาะ: เลขด่าน : รูป
  stage: {
    // 4: 'assets/ui/stage_4.webp'
  }
};
