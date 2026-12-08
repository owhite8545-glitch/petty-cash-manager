// ============================================================================
// js/i18n-translator.js
// Corporate Arabic-to-English Transliteration & Financial Notes Translation
// ============================================================================

function phoneticArabicToEnglish(arWord) {
  if (!arWord) return '';
  const charMap = {
    'ا': 'a', 'أ': 'a', 'إ': 'e', 'آ': 'aa', 'ء': '', 'ئ': 'e', 'ؤ': 'o',
    'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'j', 'ح': 'h', 'خ': 'kh',
    'د': 'd', 'ذ': 'dh', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh',
    'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'ع': 'a', 'غ': 'gh',
    'ف': 'f', 'ق': 'q', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n',
    'ه': 'h', 'و': 'w', 'ي': 'y', 'ى': 'a', 'ة': 'a'
  };
  let res = '';
  for (let i = 0; i < arWord.length; i++) {
    const ch = arWord[i];
    res += charMap[ch] !== undefined ? charMap[ch] : ch;
  }
  if (!res) return arWord;
  return res.charAt(0).toUpperCase() + res.slice(1);
}

function transliterateArabicNameToEnglish(arabicName) {
  if (!arabicName || typeof arabicName !== 'string') return '';
  let str = arabicName.trim();
  if (!str) return '';

  const compoundMap = {
    'عبد الله': 'Abdullah', 'عبدالله': 'Abdullah',
    'عبد الرحمن': 'Abdul Rahman', 'عبدالرحمن': 'Abdul Rahman',
    'عبد الرحيم': 'Abdul Raheem', 'عبدالرحيم': 'Abdul Raheem',
    'عبد العزيز': 'Abdul Aziz', 'عبدالعزيز': 'Abdul Aziz',
    'عبد السلام': 'Abdulsalam', 'عبدالسلام': 'Abdulsalam',
    'عبد الرشيد': 'Abdul Rashid', 'عبدالرشيد': 'Abdul Rashid',
    'عبد الكريم': 'Abdul Karim', 'عبدالكريم': 'Abdul Karim',
    'عبد المجيد': 'Abdul Majeed', 'عبدالمجيد': 'Abdul Majeed',
    'عبد الحميد': 'Abdul Hameed', 'عبدالحميد': 'Abdul Hameed',
    'عبد الغفور': 'Abdul Ghafoor', 'عبدالغفور': 'Abdul Ghafoor',
    'عبد القادر': 'Abdul Qadir', 'عبدالقادر': 'Abdul Qadir',
    'عبد الوهاب': 'Abdul Wahab', 'عبدالوهاب': 'Abdul Wahab',
    'عبد الحكيم': 'Abdul Hakeem', 'عبدالحكيم': 'Abdul Hakeem',
    'عبد الستار': 'Abdul Sattar', 'عبدالستار': 'Abdul Sattar',
    'عبد الجبار': 'Abdul Jabbar', 'عبدالجبار': 'Abdul Jabbar',
    'عبد الغفار': 'Abdul Ghaffar', 'عبدالغفار': 'Abdul Ghaffar',
    'عبد اللطيف': 'Abdul Latif', 'عبداللطيف': 'Abdul Latif',
    'عبد الفتاح': 'Abdul Fattah', 'عبدالفتاح': 'Abdul Fattah',
    'عبد الباسط': 'Abdul Basit', 'عبدالباسط': 'Abdul Basit',
    'عبد الرؤوف': 'Abdul Raouf', 'عبدالرؤوف': 'Abdul Raouf',
    'عبد المحسن': 'Abdul Mohsen', 'عبدالمحسن': 'Abdul Mohsen',
    'عبد العظيم': 'Abdul Azeem', 'عبدالعظيم': 'Abdul Azeem',
    'عبد الرازق': 'Abdul Razzaq', 'عبدالرازق': 'Abdul Razzaq',
    'عبد الرزاق': 'Abdul Razzaq', 'عبدالرزاق': 'Abdul Razzaq',
    'سيف الدين': 'Saifuddin', 'نور الدين': 'Nouruddin',
    'صلاح الدين': 'Salahuddin', 'علاء الدين': 'Alauddin',
    'جمال الدين': 'Jamaluddin', 'حسام الدين': 'Hossamuddin',
    'عماد الدين': 'Emaduddin', 'ضياء الدين': 'Diaauddin',
    'كمال الدين': 'Kamaluddin', 'بهاء الدين': 'Bahaauddin',
    'شمس الدين': 'Shamsuddin',
    'عبد المنعم': 'Abdul Moneim', 'عبدالمنعم': 'Abdul Moneim',
    'أبو بكر': 'Abu Bakr', 'ابو بكر': 'Abu Bakr',
    'ملاحظات يومية': 'Daily Notes', 'يوسوف ديزل': 'Youssef Diesel',
    'يوسف ديزل': 'Youssef Diesel', 'جلف انيرجى تريدنغ': 'Gulf Energy Trading',
    'جلف انيرجي تريدنج': 'Gulf Energy Trading'
  };

  for (const [arComp, enComp] of Object.entries(compoundMap)) {
    const reg = new RegExp(`(^|\\s)${arComp}(\\s|$)`, 'g');
    str = str.replace(reg, `$1${enComp}$2`);
  }

  const nameDict = {
    'محمد': 'Mohamed', 'أحمد': 'Ahmed', 'احمد': 'Ahmed', 'محمود': 'Mahmoud', 'مصطفى': 'Mustafa',
    'علي': 'Ali', 'حسين': 'Hussein', 'حسن': 'Hassan', 'إبراهيم': 'Ibrahim', 'ابراهيم': 'Ibrahim',
    'يوسف': 'Youssef', 'عمر': 'Omar', 'عثمان': 'Osman', 'طارق': 'Tariq', 'بلال': 'Bilal',
    'خالد': 'Khaled', 'سليم': 'Salim', 'سالم': 'Salem', 'فاروق': 'Farooq', 'رشيد': 'Rashid',
    'سعيد': 'Saeed', 'كريم': 'Karim', 'جمال': 'Jamal', 'كمال': 'Kamal', 'حمزة': 'Hamza',
    'ياسين': 'Yassin', 'أنور': 'Anwar', 'أمجد': 'Amjad', 'أشرف': 'Ashraf', 'ناصر': 'Nasser',
    'منصور': 'Mansoor', 'صالح': 'Saleh', 'فيصل': 'Faisal', 'سلطان': 'Sultan', 'عادل': 'Adel',
    'وليد': 'Waleed', 'سامي': 'Sami', 'زياد': 'Ziad', 'ماجد': 'Majed', 'شريف': 'Sherif',
    'حسام': 'Hossam', 'عصام': 'Essam', 'عماد': 'Emad', 'موسى': 'Musa', 'عيسى': 'Isa',
    'رضا': 'Reda', 'رمضان': 'Ramadan', 'شعبان': 'Shaaban', 'رجب': 'Rajab', 'بدر': 'Badr',
    'نور': 'Nour', 'ضياء': 'Diaa', 'بشير': 'Basheer', 'نذير': 'Natheer', 'منير': 'Muneer',
    'سمير': 'Sameer', 'أمير': 'Ameer', 'رفيق': 'Rafeeq', 'شفيق': 'Shafeeq', 'وفيق': 'Wafeeq',
    'توفيق': 'Tawfeeq', 'جابر': 'Jaber', 'صابر': 'Saber', 'شاكر': 'Shaker', 'ماهر': 'Maher',
    'باسم': 'Bassem', 'حاتم': 'Hatem', 'قاسم': 'Qasim', 'هاشم': 'Hashem', 'فارس': 'Fares',
    'سيف': 'Saif', 'جهاد': 'Jihad', 'معاذ': 'Moaz', 'حميد': 'Hameed', 'مجيد': 'Majeed',
    'وحيد': 'Waheed', 'فريد': 'Fareed', 'وجدي': 'Wajdi', 'شادي': 'Shadi', 'هادي': 'Hadi',
    'فادي': 'Fadi', 'نادي': 'Nadi', 'رامي': 'Rami', 'سامر': 'Samer', 'تامر': 'Tamer',
    'ياسر': 'Yasser', 'جاسر': 'Jasser', 'آسر': 'Asser', 'صلاح': 'Salah', 'فلاح': 'Falah',
    'نجاح': 'Najah', 'صباح': 'Sabah', 'مراد': 'Murad', 'فؤاد': 'Fouad', 'زيان': 'Zayan',
    'ريان': 'Rayan', 'إحسان': 'Ihsan', 'احسان': 'Ihsan', 'غسان': 'Ghassan', 'عفان': 'Affan',
    'نعمان': 'Noman', 'سليمان': 'Sulaiman', 'لقمان': 'Luqman', 'سلمان': 'Salman',
    'حمد': 'Hamad', 'حمدان': 'Hamdan', 'مبارك': 'Mubarak', 'مبروك': 'Mabrouk', 'مسعود': 'Masoud',
    'سعود': 'Saud', 'محبوب': 'Mahboub', 'مأمون': 'Mamoun', 'هارون': 'Haroun', 'داود': 'Dawood',
    'داوود': 'Dawood', 'إدريس': 'Idris', 'ادريس': 'Idris', 'إلياس': 'Elias', 'الياس': 'Elias',
    'يونس': 'Younis', 'أيوب': 'Ayoub', 'ايوب': 'Ayoub', 'يعقوب': 'Yaqoub', 'إسحاق': 'Ishaq',
    'اسحاق': 'Ishaq', 'إسماعيل': 'Ismail', 'اسماعيل': 'Ismail', 'زكريا': 'Zakaria',
    'يحيى': 'Yahya', 'مختار': 'Mukhtar', 'أكرم': 'Akram', 'اكرم': 'Akram', 'أيمن': 'Ayman',
    'ايمن': 'Ayman', 'أمين': 'Ameen', 'امين': 'Ameen', 'إسلام': 'Islam', 'اسلام': 'Islam',
    'همام': 'Hammam', 'عزام': 'Azzam', 'بسام': 'Bassam', 'وسام': 'Wessam', 'هشام': 'Hisham',
    'عاصم': 'Assem', 'حازم': 'Hazem', 'ناظم': 'Nazem', 'كاظم': 'Kazem', 'عازم': 'Azem',
    'غانم': 'Ghanem', 'عالم': 'Alem', 'عارف': 'Aref', 'واصف': 'Wasef', 'عاطف': 'Atef',
    'رؤوف': 'Raouf', 'لطفي': 'Lotfi', 'فتحي': 'Fathi', 'صبحي': 'Sobhi', 'شوقي': 'Shawqi',
    'فوزي': 'Fawzi', 'رمزي': 'Ramzi', 'مجدي': 'Magdi', 'رشدي': 'Roshdi', 'مهدي': 'Mehdi',
    'هاني': 'Hani', 'راضي': 'Radi', 'ماضي': 'Madi', 'قاضي': 'Qadi', 'راجي': 'Raji',
    'ناجي': 'Naji', 'باهي': 'Bahi', 'زاهي': 'Zahi', 'صافي': 'Safi', 'وافي': 'Wafi',
    'غالي': 'Ghali', 'والي': 'Wali', 'خان': 'Khan', 'ميان': 'Mian', 'شاه': 'Shah',
    'سينغ': 'Singh', 'كومار': 'Kumar', 'باتيل': 'Patel', 'شارما': 'Sharma',
    'يوسوف': 'Youssef', 'ديزل': 'Diesel', 'سولار': 'Diesel', 'ملاحظات': 'Notes', 'يومية': 'Daily',
    'جعفر': 'Jaafar', 'فهمي': 'Fahmy', 'فهمى': 'Fahmy', 'علاء': 'Alaa', 'هابيل': 'Habil',
    'انام': 'Enam', 'أنام': 'Enam', 'خليل': 'Khalil', 'لطيف': 'Latif', 'سيد': 'Sayed',
    'السيد': 'Al-Sayed', 'حجاج': 'Haggag', 'شحاتة': 'Shehata', 'شحاته': 'Shehata',
    'غريب': 'Ghareeb', 'عزت': 'Ezzat', 'رفعت': 'Refaat', 'طلعت': 'Talaat', 'ثروت': 'Tharwat',
    'نشأت': 'Nashaat', 'مدحت': 'Medhat', 'بهجت': 'Bahgat', 'رأفت': 'Raafat', 'صفوت': 'Safwat',
    'مرسي': 'Morsi', 'مرسى': 'Morsi', 'حنفي': 'Hanafy', 'حنفى': 'Hanafy', 'بدوي': 'Badawy',
    'بدوى': 'Badawy', 'سعد': 'Saad', 'مسعد': 'Mosaad', 'أسعد': 'Asaad', 'اسعد': 'Asaad',
    'زكي': 'Zaki', 'زكى': 'Zaki', 'شوقى': 'Shawqi', 'فوزى': 'Fawzi', 'مجدى': 'Magdi',
    'حمدي': 'Hamdi', 'حمدى': 'Hamdi', 'فتحى': 'Fathi', 'صبري': 'Sabri', 'صبرى': 'Sabri',
    'شكري': 'Shukri', 'شكرى': 'Shukri', 'بكري': 'Bakri', 'بكرى': 'Bakri', 'قدري': 'Qadri',
    'قدرى': 'Qadri', 'يسري': 'Yousri', 'يسرى': 'Yousri', 'حلمي': 'Helmy', 'حلمى': 'Helmy',
    'نظير': 'Nazeer', 'نبيل': 'Nabil', 'سهيل': 'Suhail', 'عقيل': 'Aqeel', 'جميل': 'Jameel',
    'جليل': 'Jaleel', 'عوض': 'Awad', 'رزق': 'Rizq', 'عطية': 'Attia', 'عطيه': 'Attia',
    'جمعة': 'Gomaa', 'جمعه': 'Gomaa', 'سلامة': 'Salama', 'سلامه': 'Salama', 'أسامة': 'Osama',
    'اسامة': 'Osama', 'اسامه': 'Osama', 'حمادة': 'Hamada', 'حماده': 'Hamada', 'عبده': 'Abdou',
    'عبدة': 'Abdou', 'طه': 'Taha', 'يس': 'Yassin', 'محسن': 'Mohsen', 'ممدوح': 'Mamdouh',
    'محروس': 'Mahrous', 'مفتاح': 'Meftah', 'منعم': 'Moneim', 'أبو': 'Abu', 'ابو': 'Abu',
    'بكر': 'Bakr', 'حيدر': 'Haider', 'عباس': 'Abbas', 'أرشد': 'Arshad', 'ارشد': 'Arshad',
    'إرشاد': 'Irshad', 'ارشاد': 'Irshad', 'شهزاد': 'Shahzad', 'نواز': 'Nawaz', 'فياض': 'Fayyaz',
    'وقاص': 'Waqas', 'إقبال': 'Iqbal', 'اقبال': 'Iqbal', 'نديم': 'Nadeem', 'وسيم': 'Waseem',
    'نعيم': 'Naeem', 'تنوير': 'Tanveer', 'شبير': 'Shabbir', 'ظهير': 'Zaheer', 'زبير': 'Zubair',
    'شاهد': 'Shahid', 'زاهد': 'Zahid', 'عابد': 'Abid', 'ساجد': 'Sajid', 'راشد': 'Rashid',
    'جاويد': 'Javed', 'نويد': 'Naveed', 'برويز': 'Parvez', 'فيروز': 'Feroz'
  };

  const parts = str.split(/\s+/).filter(Boolean);
  const translated = parts.map(part => {
    if (/^[A-Za-z\-']+$/.test(part)) return part;
    if (nameDict[part]) return nameDict[part];
    if (part.startsWith('ال') && part.length > 3) {
      const sub = part.slice(2);
      if (nameDict[sub]) return 'Al-' + nameDict[sub];
    }
    return phoneticArabicToEnglish(part);
  });

  return translated.join(' ');
}

function getPersonEnglishName(person) {
  if (!person) return '';
  if (person.nameEn && person.nameEn.trim()) {
    return person.nameEn.trim();
  }
  if (!person.name || !person.name.trim()) {
    return `Person #${person.num}`;
  }
  return transliterateArabicNameToEnglish(person.name) || person.name || `Person #${person.num}`;
}

function getPersonPrintDisplayName(person, isEn = false) {
  if (!person) return isEn ? 'Person' : 'شخص';
  if (!isEn) return getPersonDisplayName(person);
  if (person.nameEn && person.nameEn.trim()) return person.nameEn.trim();
  if (!person.name || !person.name.trim()) return `Slot #${person.num}`;
  return transliterateArabicNameToEnglish(person.name) || `Slot #${person.num}`;
}

function translateFinancialTextToEnglish(rawText) {
  if (rawText === null || rawText === undefined) return '-';
  let t = String(rawText).trim();
  if (!t || t === '-') return '-';

  // Normalize Eastern Arabic numerals
  t = t.replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 1632)).replace(/٫/g, '.');

  // Direct phrase & corporate accounting dictionary (ordered longest-first)
  const dict = [
    ['شركة وقود (WOQOD)', 'WOQOD'],
    ['شركة وقود', 'WOQOD'],
    ['جلف انيرجى تريدنغ', 'Gulf Energy Trading'],
    ['جلف انيرجي تريدنج', 'Gulf Energy Trading'],
    ['جلف انيرجى', 'Gulf Energy'],
    ['جلف انيرجي', 'Gulf Energy'],
    ['تريدنغ', 'Trading'],
    ['تريدنج', 'Trading'],
    ['⛽ بترول/وقود', 'Fuel'],
    ['⛽ بترول / وقود', 'Fuel & Petroleum'],
    ['🔧 صيانة وإصلاحات', 'Maintenance & Repairs'],
    ['🔧 صيانة', 'Maintenance'],
    ['📦 مشتريات ومواد', 'Purchases & Materials'],
    ['📦 مشتريات', 'Purchases'],
    ['☕ نثريات وضيافة', 'Hospitality & Sundries'],
    ['☕ نثريات', 'Petty Expenses'],
    ['📋 مصروفات أخرى', 'Other General Expenses'],
    ['تم تسديد الفواتير بشيك من الشركة', 'Invoices Settled via Company Cheque'],
    ['إلغاء فاتورة تسوية بطلب الإدارة', 'Settlement Invoice Reversed per Management'],
    ['دفعة عهدة الشركة الكبيرة', 'Main Company Custody Fund Advance'],
    ['تسوية فواتير سيارات وسائقين', 'Vehicles & Drivers Invoices Settlement'],
    ['تسوية فواتير سيارات وسائقي', 'Vehicles & Drivers Invoices Settlement'],
    ['تسوية تكميلية لفارق فواتير', 'Supplemental Variance Settlement for Invoices'],
    ['متبقي من أصل', 'Remaining out of'],
    ['كشف تكميلي', 'Supplemental Statement'],
    ['تسوية تكميلية', 'Supplemental Settlement'],
    ['اذن خالص وليس له شيئ', 'Settled in Full (Zero Balance)'],
    ['اذن خالص وليس له شيء', 'Settled in Full (Zero Balance)'],
    ['اذن ليس له شي', 'Settled in Full (Zero Balance)'],
    ['خالص وليس له شيئ', 'Settled in Full'],
    ['خالص وليس له شيء', 'Settled in Full'],
    ['باقى حساب الفواتير', 'Remaining Invoices Balance'],
    ['باقي حساب الفواتير', 'Remaining Invoices Balance'],
    ['فواتير سابقة فقط', 'Prior Invoices Only'],
    ['تم اخذ خمسة الاف', 'Received 5,000'],
    ['تم أخذ خمسة آلاف', 'Received 5,000'],
    ['خمسة الاف', '5,000'],
    ['خمسة آلاف', '5,000'],
    ['سوف يتم اذضافتها عليا', 'to be added to account'],
    ['سوف يتم اضافتها عليا', 'to be added to account'],
    ['سوف يتم إضافتها علي', 'to be added to account'],
    ['لتكملة الديزل', 'to cover Diesel'],
    ['لتكملة السولار', 'to cover Diesel'],
    ['بشيك من الشركة', 'via Company Cheque'],
    ['عليه سابقا', 'Prior Debit:'],
    ['عليه سابقاً', 'Prior Debit:'],
    ['له سابقا', 'Prior Credit:'],
    ['له سابقاً', 'Prior Credit:'],
    ['اذن له', '- Net Credit Due:'],
    ['إذن له', '- Net Credit Due:'],
    ['اذن عليه', '- Net Balance Owed:'],
    ['إذن عليه', '- Net Balance Owed:'],
    ['تم اخذ', 'Received'],
    ['تم أخذ', 'Received'],
    ['غير محدد', 'Not Specified'],
    ['بدون نص', 'No Description'],
    ['فواتير شهر', 'Invoices -'],
    ['حركة شهر', 'Movement -'],
    ['شهر يناير', 'January'], ['شهر فبراير', 'February'], ['شهر مارس', 'March'],
    ['شهر إبريل', 'April'], ['شهر أبريل', 'April'], ['شهر ابريل', 'April'],
    ['شهر مايو', 'May'], ['شهر يونيو', 'June'], ['شهر يوليو', 'July'],
    ['شهر أغسطس', 'August'], ['شهر اغسطس', 'August'], ['شهر سبتمبر', 'September'],
    ['شهر أكتوبر', 'October'], ['شهر اكتوبر', 'October'], ['شهر نوفمبر', 'November'],
    ['شهر ديسمبر', 'December'],
    ['يناير', 'January'], ['فبراير', 'February'], ['مارس', 'March'],
    ['إبريل', 'April'], ['أبريل', 'April'], ['ابريل', 'April'],
    ['مايو', 'May'], ['يونيو', 'June'], ['يوليو', 'July'],
    ['أغسطس', 'August'], ['اغسطس', 'August'], ['سبتمبر', 'September'],
    ['أكتوبر', 'October'], ['اكتوبر', 'October'], ['نوفمبر', 'November'], ['ديسمبر', 'December'],
    ['الأحد', 'Sunday'], ['الاثنين', 'Monday'], ['الإثنين', 'Monday'],
    ['الثلاثاء', 'Tuesday'], ['الأربعاء', 'Wednesday'], ['الاربعاء', 'Wednesday'],
    ['الخميس', 'Thursday'], ['الجمعة', 'Friday'], ['السبت', 'Saturday'],
    ['دفعة عهدة', 'Custody Advance'],
    ['عهدة نقدية', 'Cash Custody'],
    ['عهدة', 'Custody'],
    ['تسوية', 'Settlement'],
    ['تصفية', 'Clearance'],
    ['فواتير', 'Invoices'],
    ['فاتورة', 'Invoice'],
    ['شيك رقم', 'Cheque No.'],
    ['شيك', 'Cheque'],
    ['تحويل بنكي', 'Bank Transfer'],
    ['تحويل', 'Transfer'],
    ['ديزل', 'Diesel'],
    ['سولار', 'Diesel'],
    ['بنزين', 'Petrol'],
    ['أسبوع', 'Week'],
    ['اسبوع', 'Week'],
    ['يوم', 'Day'],
    ['سنة', 'Year'],
    ['من أ ', 'from Mr. '],
    ['من أ.', 'from Mr. '],
    ['م عادل', 'Eng. Adel'],
    ['م. عادل', 'Eng. Adel'],
    ['أ فهمى', 'Mr. Fahmy'],
    ['أ فهمي', 'Mr. Fahmy'],
    ['أ. فهمي', 'Mr. Fahmy']
  ];

  // Handle "عدد N فاتورة / فواتير" -> "N Invoices:"
  t = t.replace(/عدد\s*(\d+)\s*(?:فاتورة|فواتير)/g, '$1 Invoices:');

  // Project / site names: "مشروع لوسيل" -> "Lusail Project", "موقع المطار" -> "Airport Site"
  t = t.replace(/^(مشروع|موقع)\s+(.+)$/u, (m, kind, rest) => `${rest} ${kind === 'مشروع' ? 'Project' : 'Site'}`);

  // Well-known Qatar sites & places (whole-word only, so words like "السداد" are never altered)
  const places = [
    ['المنطقة الصناعية', 'Industrial Area'], ['الصناعية', 'Industrial Area'],
    ['رأس لفان', 'Ras Laffan'], ['راس لفان', 'Ras Laffan'], ['أم صلال', 'Umm Salal'], ['ام صلال', 'Umm Salal'],
    ['لوسيل', 'Lusail'], ['المطار', 'Airport'], ['الوكرة', 'Al Wakrah'], ['الوكره', 'Al Wakrah'],
    ['الدوحة', 'Doha'], ['الدوحه', 'Doha'], ['الخور', 'Al Khor'], ['الريان', 'Al Rayyan'],
    ['مسيعيد', 'Mesaieed'], ['الدفنة', 'Al Dafna'], ['اللؤلؤة', 'The Pearl'], ['الغرافة', 'Al Gharrafa'],
    ['السد', 'Al Sadd'], ['الشمال', 'Al Shamal'], ['الوكير', 'Al Wukair'], ['دخان', 'Dukhan'],
    ['الشحانية', 'Al Shahaniya'], ['معيذر', 'Muaither'], ['بروة', 'Barwa'], ['الوعب', 'Al Waab'],
    ['مشيرب', 'Msheireb'], ['الثمامة', 'Al Thumama'], ['سميسمة', 'Simaisma'], ['الذخيرة', 'Al Thakhira'],
    ['المشاريع', 'Projects'], ['مشاريع', 'Projects'], ['مشروعات', 'Projects'], ['مشروع', 'Project'],
    ['المواقع', 'Sites'], ['مواقع', 'Sites'], ['موقع', 'Site'],
    ['الجديد', 'New'], ['جديد', 'New'], ['تم السداد', 'Paid'], ['السداد', 'Payment']
  ];
  for (const [ar, en] of places) {
    t = t.replace(new RegExp(`(?<![\\u0600-\\u06FF])${ar}(?![\\u0600-\\u06FF])`, 'g'), en);
  }

  for (const [ar, en] of dict) {
    if (t.includes(ar)) {
      t = t.split(ar).join(en);
    }
  }

  // Apply existing note and vehicle/department translators
  t = translateDispatchMetaToEnglish(t);
  t = translateDispatchNoteToEnglish(t);

  // Transliterate any remaining Arabic words (e.g., proper names embedded in notes)
  t = t.replace(/[\u0600-\u06FF]+(?:\s+[\u0600-\u06FF]+)*/g, (match) => {
    const cleaned = match.trim();
    if (!cleaned) return match;
    if (cleaned === 'من') return 'from';
    if (cleaned === 'إلى' || cleaned === 'الى') return 'to';
    if (cleaned === 'في' || cleaned === 'فى') return 'in';
    if (cleaned === 'على') return 'on';
    if (cleaned === 'عن') return 'for';
    if (cleaned === 'مع') return 'with';
    if (cleaned === 'أ' || cleaned === 'ا') return 'Mr.';
    if (cleaned === 'م') return 'Eng.';
    return transliterateArabicNameToEnglish(cleaned);
  });

  return t.replace(/\s{2,}/g, ' ').trim() || '-';
}

function translateDispatchNoteToEnglish(note) {
  if (!note || typeof note !== 'string') return '-';
  let t = note.trim();
  if (!t) return '-';

  const phrases = [
    { ar: 'وقود وصيانة', en: 'Fuel & Maintenance' },
    { ar: 'وقود وبترول', en: 'Fuel' },
    { ar: 'صيانة وتصليح', en: 'Maintenance & Repair' },
    { ar: 'صيانة كبرى', en: 'Major Maintenance' },
    { ar: 'قطع غيار', en: 'Spare Parts' },
    { ar: 'تغيير زيت', en: 'Oil Change' },
    { ar: 'تبديل عجلات', en: 'Tire Replacement' },
    { ar: 'عجلات وإطارات', en: 'Tires' },
    { ar: 'غسيل سيارة', en: 'Car Wash' },
    { ar: 'سلفة رحلة', en: 'Trip Advance' },
    { ar: 'سلفة نقدية', en: 'Cash Advance' },
    { ar: 'سلفة طارئة', en: 'Emergency Advance' },
    { ar: 'مشتريات وقرطاسية', en: 'Stationery & Purchases' },
    { ar: 'أدوات مكتبية', en: 'Office Supplies' },
    { ar: 'مستلزمات مكتب', en: 'Office Materials' },
    { ar: 'نثريات ومشتريات', en: 'Petty Purchases' },
    { ar: 'رسوم فحص', en: 'Inspection Fees' },
    { ar: 'تجديد ترخيص', en: 'License Renewal' },
    { ar: 'بترول', en: 'Fuel' },
    { ar: 'وقود', en: 'Fuel' },
    { ar: 'صيانة', en: 'Maintenance' },
    { ar: 'تصليح', en: 'Repair' },
    { ar: 'سلفة', en: 'Advance' },
    { ar: 'سلفه', en: 'Advance' },
    { ar: 'مشتريات', en: 'Purchases' },
    { ar: 'نثريات', en: 'Petty Expenses' },
    { ar: 'غسيل', en: 'Car Wash' },
    { ar: 'إطارات', en: 'Tires' },
    { ar: 'عجلات', en: 'Tires' },
    { ar: 'زيت', en: 'Oil' },
    { ar: 'رسوم', en: 'Fees' }
  ];

  for (const p of phrases) {
    t = t.replace(new RegExp(p.ar, 'gi'), p.en);
  }
  return t;
}

function translateDispatchMetaToEnglish(meta) {
  if (!meta || typeof meta !== 'string') return '-';
  let t = meta.trim();
  if (!t) return '-';
  t = t.replace(/(سيارة|سياره)\s*(\d+)/gi, 'Vehicle $2');
  t = t.replace(/سيارة|سياره/gi, 'Vehicle');
  t = t.replace(/باص/gi, 'Bus');
  t = t.replace(/شاحنة|شاحنه/gi, 'Truck');
  t = t.replace(/المكتب/gi, 'Office');
  t = t.replace(/المشتريات/gi, 'Purchases');
  t = t.replace(/الصيانة|الصيانه/gi, 'Maintenance');
  t = t.replace(/المستودع/gi, 'Warehouse');
  t = t.replace(/الورشة|الورشه/gi, 'Workshop');
  t = t.replace(/الإدارة|الادارة|الاداره/gi, 'Management');
  return t;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    phoneticArabicToEnglish,
    transliterateArabicNameToEnglish,
    getPersonEnglishName,
    getPersonPrintDisplayName,
    translateFinancialTextToEnglish,
    translateDispatchNoteToEnglish,
    translateDispatchMetaToEnglish
  };
}
