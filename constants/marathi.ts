const M = {
  // App
  appTitle: 'ग्रामपंचायत',
  appSubtitle: 'डिजिटल कर व्यवस्थापन प्रणाली',
  appVersion: 'आवृत्ती १.०.०',

  // Login
  loginTitle: 'लॉगिन करा',
  userId: 'वापरकर्ता आयडी',
  enterUserId: 'वापरकर्ता आयडी टाका',
  password: 'पासवर्ड',
  enterPassword: 'पासवर्ड टाका',
  login: 'लॉगिन करा',
  forgotPassword: 'पासवर्ड विसरलात?',
  demoMode: 'डेमो मोड',
  demoAccounts: 'डेमो खाती:',
  selectDistrict: 'जिल्हा निवडा',
  selectTaluka: 'तालुका निवडा',
  selectGP: 'ग्रामपंचायत निवडा',
  selectFinYear: 'आर्थिक वर्ष',
  district: 'जिल्हा',
  taluka: 'तालुका',
  gramPanchayat: 'ग्रामपंचायत',
  financialYear: 'आर्थिक वर्ष',

  // Roles
  superAdmin: 'सुपर अॅडमिन',
  districtOfficer: 'जिल्हा अधिकारी',
  talukaOfficer: 'तालुका अधिकारी',
  gramsevak: 'ग्रामसेवक',
  employee: 'कर्मचारी',
  sarpanch: 'सरपंच',
  citizen: 'नागरिक',

  // Navigation
  dashboard: 'डॅशबोर्ड',
  search: 'शोधा',
  approve: 'मंजुरी',
  history: 'इतिहास',
  reports: 'रिपोर्ट',
  profile: 'प्रोफाइल',
  notifications: 'सूचना',
  complaints: 'तक्रारी',
  settings: 'सेटिंग्ज',
  logout: 'बाहेर पडा',

  // Dashboard
  todaysCollection: 'आजची वसुली',
  monthlyCollection: 'मासिक वसुली',
  yearlyCollection: 'वार्षिक वसुली',
  pendingVerification: 'प्रलंबित मंजुरी',
  pendingAmount: 'थकबाकी',
  approvedToday: 'आज मंजूर',
  rejectedToday: 'आज नाकारलेले',
  cashCollection: 'रोख वसुली',
  qrCollection: 'QR वसुली',
  totalProperties: 'एकूण मालमत्ता',
  totalRecovery: 'एकूण वसुली %',
  pendingComplaints: 'प्रलंबित तक्रारी',

  // Quick Actions
  collectTax: 'कर वसुली',
  searchProperty: 'मालमत्ता शोधा',
  pendingApproval: 'मंजुरी प्रलंबित',
  viewReports: 'रिपोर्ट पहा',
  importExcel: 'Excel आयात',
  manageEmployees: 'कर्मचारी',

  // Property
  propertyNumber: 'मालमत्ता क्रमांक',
  ownerName: 'मालक नाव',
  ownerMobile: 'मोबाइल',
  address: 'पत्ता',
  ward: 'वार्ड',
  houseType: 'घर प्रकार',
  propertyDetails: 'मालमत्ता तपशील',
  noPropertyFound: 'मालमत्ता सापडली नाही',
  searchHint: 'नाव, मोबाइल किंवा क्रमांकाने शोधा',
  viewDetails: 'तपशील पहा',

  // Tax Types
  houseTax: 'घरपट्टी',
  lightingTax: 'दिवाबत्ती',
  healthTax: 'आरोग्य कर',
  generalWaterTax: 'सामान्य पाणीपट्टी',
  specialWaterTax: 'विशेष पाणीपट्टी',
  penalty: 'दंड',
  noticeFee: 'नोटीस शुल्क',
  warrantFee: 'वॉरंट शुल्क',

  // Tax Table Columns
  prevDemand: 'मागील मागणी',
  prevPaid: 'मागील भरणा',
  currDemand: 'सध्याची मागणी',
  currPaid: 'सध्याचा भरणा',
  balance: 'शिल्लक',
  total: 'एकूण',

  // Payment
  paymentMode: 'पेमेंट पद्धत',
  cash: 'रोख',
  qrPayment: 'QR पेमेंट',
  cashAndQr: 'रोख + QR',
  cashAmount: 'रोख रक्कम',
  qrAmount: 'QR रक्कम',
  totalAmount: 'एकूण रक्कम',
  utrNumber: 'UTR क्रमांक',
  enterUtr: 'UTR क्रमांक टाका',
  verifyUtr: 'UTR पडताळणी करा',
  upiId: 'UPI आयडी',
  scanQr: 'QR स्कॅन करा',
  openUpi: 'UPI उघडा',

  // Approval
  pendingTransactions: 'प्रलंबित व्यवहार',
  approveCollection: 'वसुली मंजूर करा',
  rejectCollection: 'वसुली नाकारा',
  rejectReason: 'नकार कारण',
  enterRejectReason: 'नकाराचे कारण टाका (आवश्यक)',
  confirmed: 'मंजूर',
  rejected: 'नाकारलेले',
  pending: 'प्रलंबित',
  cancelled: 'रद्द',

  // Receipt
  receipt: 'पावती',
  receiptNumber: 'पावती क्रमांक',
  receiptDate: 'पावती दिनांक',
  collector: 'जमाकर्ता',
  approvedBy: 'मंजूर केलेले',
  downloadReceipt: 'पावती डाउनलोड करा',
  printReceipt: 'प्रिंट करा',
  shareReceipt: 'शेअर करा',
  receiptGenerated: 'पावती तयार झाली',

  // Transaction
  transactionId: 'व्यवहार क्रमांक',
  collectionDate: 'वसुली दिनांक',
  noTransactions: 'कोणतेही व्यवहार नाहीत',
  recentTransactions: 'अलीकडील व्यवहार',
  allTransactions: 'सर्व व्यवहार',

  // Status
  statusPending: 'प्रलंबित',
  statusApproved: 'मंजूर',
  statusRejected: 'नाकारलेले',
  statusCancelled: 'रद्द',

  // Notifications
  noNotifications: 'कोणत्याही सूचना नाहीत',
  markAllRead: 'सर्व वाचले म्हणून चिन्हांकित करा',

  // Complaints
  newComplaint: 'नवीन तक्रार',
  complaintNumber: 'तक्रार क्रमांक',
  complaintSubject: 'विषय',
  complaintDescription: 'वर्णन',
  submitComplaint: 'तक्रार दाखल करा',
  noComplaints: 'कोणत्याही तक्रारी नाहीत',

  // Profile
  myProfile: 'माझी प्रोफाइल',
  changePassword: 'पासवर्ड बदला',
  editProfile: 'प्रोफाइल संपादित करा',
  joiningDate: 'रुजू दिनांक',
  designation: 'पद',

  // Reports
  dailyReport: 'दैनंदिन रिपोर्ट',
  monthlyReport: 'मासिक रिपोर्ट',
  yearlyReport: 'वार्षिक रिपोर्ट',
  employeeReport: 'कर्मचारी रिपोर्ट',
  pendingReport: 'थकबाकी रिपोर्ट',
  taxWiseReport: 'करनिहाय रिपोर्ट',
  wardWiseReport: 'वार्डनिहाय रिपोर्ट',
  downloadPdf: 'PDF डाउनलोड करा',
  downloadExcel: 'Excel डाउनलोड करा',

  // Buttons
  submit: 'जमा करा',
  save: 'जतन करा',
  cancel: 'रद्द करा',
  back: 'मागे',
  next: 'पुढे',
  confirm: 'पुष्टी करा',
  close: 'बंद करा',
  refresh: 'ताजे करा',
  loadMore: 'अधिक पहा',

  // Errors
  error: 'त्रुटी',
  fillAllFields: 'कृपया सर्व माहिती भरा.',
  invalidCredentials: 'चुकीचा वापरकर्ता आयडी किंवा पासवर्ड.',
  loginFailed: 'लॉगिन अयशस्वी. पुन्हा प्रयत्न करा.',
  networkError: 'इंटरनेट उपलब्ध नाही. कृपया पुन्हा प्रयत्न करा.',
  amountExceedsDemand: 'वसुली रक्कम मागणीपेक्षा जास्त असू शकत नाही.',
  duplicateUtr: 'हा UTR क्रमांक आधीच वापरला गेला आहे.',
  utrRequired: 'QR पेमेंटसाठी UTR क्रमांक आवश्यक आहे.',

  // Success
  success: 'यशस्वी',
  collectionSubmitted: 'वसुली यशस्वीरीत्या सादर केली. ग्रामसेवकाच्या मंजुरीसाठी प्रलंबित.',
  collectionApproved: 'वसुली मंजूर झाली. पावती तयार झाली.',
  collectionRejected: 'वसुली नाकारली.',
  complaintSubmitted: 'तक्रार यशस्वीरीत्या दाखल झाली.',
  profileUpdated: 'प्रोफाइल अद्ययावत झाली.',

  // Empty states
  noData: 'माहिती उपलब्ध नाही',
  noPendingApprovals: 'कोणतीही प्रलंबित मंजुरी नाही',
  noHistoryFound: 'इतिहास सापडला नाही',

  // Misc
  currency: '₹',
  loading: 'लोड होत आहे...',
  today: 'आज',
  thisMonth: 'या महिन्यात',
  thisYear: 'या वर्षात',
  all: 'सर्व',
  verify: 'पडताळणी करा',
  approved: 'मंजूर',
  amount: 'रक्कम',
  date: 'दिनांक',
  time: 'वेळ',
  by: 'द्वारे',
  reason: 'कारण',
  remarks: 'शेरा',
  from: 'पासून',
  to: 'पर्यंत',
  employee: 'कर्मचारी',
  property: 'मालमत्ता',
  na: 'लागू नाही',

  // QR Payment
  enterUtrNumber: 'UTR क्रमांक टाका',
  invalidUtr: 'UTR क्रमांक चुकीचा आहे (१२-२२ अक्षरे/अंक).',
  verifyAndSubmit: 'पडताळणी करा आणि जमा करा',
};

export default M;
