// Data 6 Kategori Budaya Nusantara & Master Data Mahasiswa
// 100% lokal agar bisa langsung dijalankan lewat file:// tanpa server.

window.PRODI_LIST = [
  'Bioteknologi',
  'Bioproses',
  'Manajemen Rekayasa',
  'Teknik Metalurgi',
  'Teknologi Rekayasa Perangkat Lunak',
  'Teknologi Informasi',
  'Teknologi Komputer',
  'Sistem Informasi',
  'Teknik Elektro',
  'Informatika'
];

window.ANGKATAN_LIST = ['2023', '2024', '2025', '2026'];

window.PUZZLE_CATEGORIES = [
  {
    id: 'permainan-tradisional',
    name: 'Permainan Tradisional',
    title: 'Bakiak Nusantara',
    origin: 'Sumatra Barat & Berbagai Daerah di Indonesia',
    icon: '🎯',
    accent: '#FFDE59',
    badgeClass: 'pill-gold',
    cheer: 'Kamu dapet Permainan Tradisional! Siap kompak menyusun serunya Bakiak Nusantara?',
    fact: 'Bakiak (terompah panjang) melatih kekompakan, komunikasi, dan semangat gotong royong—persis seperti nilai Pancasila Sila ke-3!',
    image: 'assets/images/permainan-tradisional/bakiak.jpg'
  },
  {
    id: 'pakaian-adat',
    name: 'Pakaian Adat',
    title: 'Kain Ulos Batak',
    origin: 'Sumatra Utara (Batak)',
    icon: '👘',
    accent: '#D8B4FE',
    badgeClass: 'pill-purple',
    cheer: 'Kamu dapet Pakaian Adat! Saatnya merangkai motif indah Kain Ulos kebanggaan Sumatra Utara!',
    fact: 'Ulos adalah kain tenun tradisional masyarakat Batak yang melambangkan kehangatan, kasih sayang, dan doa restu bagi pemakainya.',
    image: 'assets/images/pakaian-adat/ulos.jpg'
  },
  {
    id: 'rumah-adat',
    name: 'Rumah Adat',
    title: 'Rumah Gadang',
    origin: 'Sumatra Barat (Minangkabau)',
    icon: '🏛️',
    accent: '#86EFAC',
    badgeClass: 'pill-mint',
    cheer: 'Kamu dapet Rumah Adat! Siap jadi arsitek Gen-Z yang menyusun megahnya Rumah Gadang?',
    fact: 'Atap melengkung runcing bernama Gonjong pada Rumah Gadang melambangkan tanduk kerbau serta kebijaksanaan adat Minangkabau.',
    image: 'assets/images/rumah-adat/rumah-gadang.jpg'
  },
  {
    id: 'tarian-daerah',
    name: 'Tarian Daerah',
    title: 'Tari Pendet',
    origin: 'Bali',
    icon: '💃',
    accent: '#FDBA74',
    badgeClass: 'pill-coral',
    cheer: 'Kamu dapet Tarian Daerah! Yuk susun pesona gerak anggun Tari Pendet dari Pulau Dewata!',
    fact: 'Tari Pendet awalnya merupakan tarian pemujaan di pura Bali, kini juga menjadi tarian penyambutan penuh kehangatan bagi tamu.',
    image: 'assets/images/tarian-daerah/pendet.jpg'
  },
  {
    id: 'alat-musik-tradisional',
    name: 'Alat Musik Tradisional',
    title: 'Gamelan Nusantara',
    origin: 'Jawa & Bali',
    icon: '🎵',
    accent: '#7DD3FC',
    badgeClass: 'pill-sky',
    cheer: 'Kamu dapet Alat Musik Tradisional! Siap merangkai harmoni Gamelan yang mendunia?',
    fact: 'Gamelan telah diakui UNESCO sebagai Warisan Budaya Takbenda Dunia—keindahannya lahir dari harmoni puluhan instrumen yang dimainkan bersama.',
    image: 'assets/images/alat-musik-tradisional/gamelan.jpg'
  },
  {
    id: 'makanan-khas-daerah',
    name: 'Makanan Khas Daerah',
    title: 'Rendang Minang',
    origin: 'Sumatra Barat',
    icon: '🍲',
    accent: '#FCA5A5',
    badgeClass: 'pill-red',
    cheer: 'Kamu dapet Makanan Khas Daerah! Awas ikutan laper pas nyusun potongan Rendang ya!',
    fact: 'Rendang dimasak perlahan dengan santan dan rempah pilihan hingga meresap sempurna—sering dinobatkan sebagai salah satu makanan terlezat di dunia!',
    image: 'assets/images/makanan-khas-daerah/rendang.jpg'
  }
];
