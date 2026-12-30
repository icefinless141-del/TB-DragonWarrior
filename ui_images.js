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

  // รูปสนามตามที่เลือกใน stage_creator (เลขสนาม : รูป)
  arena: {
    0: 'assets/stage/1753278239785.png', // ชายฝั่งยามค่ำ
    1: 'assets/stage/1753278239794.png', // หุบเขาพระอาทิตย์ตก
    2: 'assets/stage/1754164637753.png', // หุบเขาหินทรายยามเย็น
    3: 'assets/stage/1754164637785.png', // หุบเขาหินทรายฟ้าใส
    4: 'assets/stage/1754164637845.png', // หุบเขาหินทรายพายุทราย
    5: 'assets/stage/1758398837525.png', // หน้าผาและลำธาร
    6: 'assets/stage/1758398837556.png', // ทุ่งหญ้าและฟาร์ม
    7: 'assets/stage/1758398837573.png', // บ้านแคปซูลยามค่ำ
    8: 'assets/stage/1758398837592.png', // บ้านแคปซูลกลางวัน
    9: 'assets/stage/1761688907412.png', // ดาวนาเม็ก
    10: 'assets/stage/1761688907330.png', // ดาวนาเม็กเทพมังกร
    11: 'assets/stage/1761688907115.png', // ดาวนาเม็กใกล้ระเบิด
  },

  // การ์ดด่าน: รูปกลางของแต่ละหมวด
  stageStory: 'assets/ui/stage_story.webp',
  stageEvent: 'assets/ui/stage_event.webp',
  // ถ้าบางด่านอยากใช้รูปเฉพาะ: เลขด่าน : รูป
  stage: {
    // 4: 'assets/ui/stage_4.webp'
  }
};
