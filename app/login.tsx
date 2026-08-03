import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, ActivityIndicator, Alert, Image, Platform,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/contexts/AuthContext';
import { router } from 'expo-router';
import M from '@/constants/marathi';

// ── Static location data — जळगाव जिल्हा (सर्व 15 तालुके, 1153 ग्रामपंचायती) ──
const DISTRICTS = ['जळगाव'];
const TALUKAS: Record<string, string[]> = {
  'जळगाव': ['अमळनेर','भडगाव','भुसावळ','बोदवड','चाळीसगाव','चोपडा','धरणगाव','एरंडोल','जळगाव','जामनेर','मुक्ताईनगर','पाचोरा','पारोळा','रावेर','यावल'],
};
const GPS: Record<string, string[]> = {
  'अमळनेर': ["Amalgaon","Amode","Anchalvadi","Anturli","Ardi","Atale","Bahadarvadi","Bamhane","Bharvas","Bhilali","Bodarde","Bohare","Chaubari","Chopdai","Dahiwad","Dahiwad kh","Dapori bk","Deogaon","Dhanora","Dhar","Dhavade","Dheku kh","Dheku seem","Dodhvad","Donger bk.","Eklahare","Ekrukhi","Ektas","Fafore bk","Gadkhamb","Galvade bk","Galvade kh","Gandhali","Gangapuri","Govardhan","Hedave","Hingone bk","Hingone kh pa","Hingone kh pj","Indrapimpri","Jaitpir","Jalod","Janve","Javkhede","Junone","Kalali","Kalambe","Kalamsare","Kamatvadi","Kandari kh","Kanhere","Karankhede","Kavpimpri","Khadake","Khaperkheda","Khaushi","Khedi kh p.a.","Khedi kh pj","Kondhaval","Kurhe bk","Kurhe kh","Lon bk","Lon kh","Lon seem","Loncharam","Londhave","Malpur","Mandal","Mangrul","Marwad","Mathagavhan","Mehargaon","Mhasale","Mudi pa","Mudi pra da.","Mungase","Nagaon bk","Nagaon kh","Nandgaon","Nandri","Nimb","Nimbhora","Nimzari","Nisardi","Padalse","Padase","Palasdal","Patonda","Pilode","Pimpale bk","Pimpale kh.","Pimpali pj","Pingalvade","Pra. dangari","Radhavan","Rameshwar bk","Rameshwar kh","Ranaiche","RANAICHE BK","Rundhati","Sabgavhan","Sadawan bk","Sarbete bk","Sarbete kh","Satri","Savkhede","Shahapur","Shirsale bk","Shirud","Sonkhedi","Sundarpatti","Takarkhede","Talwade","Tandali","Taskhede","Vaghode","Vasare","Wavade","Zadi"],
  'भडगाव': ["Adalase","Amadade","Anchalgaon","Anjanvihire","Anturli bk.","Bambrud pb.","Bambrud pr.utran","Batsar","Bhalad kh.","Bhatkhande bk.","Bhattgaon","Bhortek bk.","Bodarde","Bornar","Ghusardi kh.","Girad","Gondgaon","Gudhe","Juwardi","Kajgaon","Kanashi","Khedgaon kh","Kolgaon","Kothali","Lon pb.","Lon pr .utran","Mahindade","Malgaon","Manki","Nimbhora","Palaskhede","Pandhard","Parsodi","Pathrad","Picharde","Pimpalgaon bk.","Pimparkhed","Primpri hat","Savade","Shindi","Shivani","Tandalwadi","Vadaji","Vadgaon bk.","Vadgaon Nalbandi","Wade","Wak","Walwadi bk","Warkhed"],
  'भुसावळ': ["Achegaon","Anjansonde","Belvhal","Bohardi bk","Chorwad","Daryapur","Fekari","Fulgaon","Gojore","Hatnur","Jadgaon","Jogalkhede","Kahurkhede","Kandari","Kanhale bk","Kanhale kh","Kathaore bk","Kathore kh.","Khadake","Khandale","Kinhi","Kurhe pn.","Mandavedigar","Manyarkhede","Mondhale","Pimpalgaon bk","Pimpalgaon kh","Pimprisekam","Sakari","Sakegaon","Shindi","Sunasgaon","Susari","Tahakali","Talwel","Varadsim","Vazarkhede","Velhale","Wanjole"],
  'बोदवड': ["Amadgaon","Bhankheda pb.","Chichkhade pb","Chikhali bk.","Chinchakhede Sim.","Dhonkheda","Ghankhede","Golegaon khd.","Harankhede","Hingane","Jalchakra bk.","Jamthi","Junone","Karanji","Kolhadi","Kurha hardo","Lonwadi","Manmodi","Manur bk.","Manur khd.","Muktal","Nadgaon","Nandagaon","Nimkhede","Rajur","Salshingi","Shelwad","Shirsala","Surwade bk.","Surwade khd.","Vadaji","Varad bk.","Varkhede bk.","Varkhede khd.","Vichave","Waki","Yengaon","Yeoti"],
  'चाळीसगाव': ["Adgaon","Alwadi","Andhari","Bahal","Bangaon","Bhadli","Bhamere","Bhandari bk","Bhandari kh","Bhave","Bhilwad","Bholane","Bodwad","Borkhede bk","Borkhede kh","Chamanwadi","Chandgaon bk","Chandgaon kh","Dahiwad","Damdamwadi","Dasanoor","Dhamangaon","Dhekanmoha","Dondaicha","Fardapur","Goregaon bk","Goregaon kh","Gothane","Harsul bk","Harsul kh","Hingane bk","Hingane kh","Jadhavwadi","Jambe","Javkhede","Kalaswadi","Kalwad","Kanhegaon","Karanjali","Kharvad","Kharvadkhurd","Kolgaon","Kondi","Kothali","Kurha Yashvant","Kushti","Loni bk","Loni kh","Madhi","Mahore","Manegaon bk","Manegaon kh","Mangalwadgaon bk","Mangalwadgaon kh","Mhasawad","Mithale","Mohadi","Mohegaon","Murnawad","Nagad bk","Nagad kh","Nagaon bk","Nagaon kh","Nandgaon","Nanduri","Natephal","Nimbhore kh","Nimbhore bk","Nirdesh","Nisardi","Ondhe","Palaskhede","Palaskhede kh","Pangri bk","Pangri kh","Pimpalgaon bk","Pimpalgaon kh","Pokhri","Rajur","Rohile","Sagwad","Sakhar bk","Sakhar kh","Shelpimpri","Shelwad","Shendurwade","Shevri","Shirawade","Shirsad","Shirsali","Shivara","Shirpur pj","Shirud","Sonwad","Sukhana","Supne","Talwade","Tamaswadi","Tandali","Tarwadi","Titvi bk","Titvi kh","Undri","Vadner","Vasad","Vedhe","Waghad","Waghoda","Wakad","Wakadi","Warsane","Yaval","Yede"],
  'चोपडा': ["Adawad","Adgaon","Ajantisim","Akulkhede","Ambade","Andhari","Anturli","Asankhede","Avhane","Avhat","Bambrud","Bhaste","Bhavasar","Bhavar","Bhimthadi","Bhistbag","Bhokar","Bodkha","Borade","Borkheda","Chandgaon","Chandsar bk","Chandsar kh","Chinchkhede","Chopda (Rural)","Dahiwad","Damde","Dasanur","Dengaon bk","Dengaon kh","Deur","Dhanaj","Dharangaon","Dhondmali","Dighe","Dongarkhede","Ekdare","Fulsavale","Girde","Gondur","Gowal","Harangul","Jarkheda","Jategaon bk","Jategaon kh","Javkhede","Junewadi","Junone","Kamode","Kanhegaon","Kansad","Kasari","Kathipada","Kavthe","Kayatgaon","Khadake","Khadgaon","Khasala","Khiradale","Kinhi","Kodoli","Kolde","Koral bk","Koral kh","Kudale bk","Kudale kh","Kurha","Limbgaon","Lohara","Loni","Mahori","Mandal","Mandave","Mangrul","Manwel","Mehargaon","Mhasave","Mohadi","Nagad","Nagaon","Nagzari","Nalwad","Nidhone","Niphad","Nisardi","Padalse","Palaskhede","Palasner","Palkhed","Pangri","Pimpalgaon bk","Pimpalgaon kh","Pimparkhed","Pohadol","Rajur","Rampur","Ranala"],
  'धरणगाव': ["Ahire bk.","Anjanvihire","Anore","Avhani","Babhulgaon","Bamhane","Barad bk.","Barad kh.","Bhagdare","Bhalod","Bhamkhede","Bhandari","Bhortek","Bhurkhede","Borkhed bk.","Borkhede kh.","Brahmanpuri","Chandgaon","Changdev","Chikhali","Chinchkhede","Chinchpad","Dabha","Dahigaon","Dhanore bk.","Dhanore kh.","Dheku","Dholaichapada","Dhulwad bk.","Dhulwad kh.","Ekdara","Ekrukhi","Gavhane bk.","Gavhane kh.","Ghoti","Golegaon","Gondur","Hasnapur","Hingne","Itkarkhede","Jamle","Janori","Janwe bk.","Janwe kh.","Javkhede bk.","Javkhede kh.","Kalaswad","Kandari","Kaneri","Karade","Karkhede","Kelzar","Khamkhede bk.","Khamkhede kh.","Khetasangvi","Khirde","Kolhade","Koregaon","Kothali bk.","Kothali kh.","Limbgaon","Loni bk.","Loni kh.","Malkhede","Mandal","Mangrul","Mehrun bk.","Mehrun kh.","Mhasave","Nandgaon","Nerala","Nisardi","Palasdal","Panwad","Pathar"],
  'एरंडोल': ["Adgaon","Anandnagar","Anturli kd","Bamhane","Bhalgaon bk.","Bhalgaon kh.","Bhalod","Bhandari","Bhokarbari","Bhokar","Bodwad","Borkheda","Bramhangaon","Chandgaon","Chikhali","Chinchkhede","Dahiwal","Dahiwad bk.","Dahiwad kh.","Dambale","Dapori","Dhabne bk.","Dhabne kh.","Dhanora bk.","Dhanora kh.","Dheku","Dhekarmohe","Dhondmal","Erandol (R)","Gidhade","Govalkhede","Hingone","Janori","Junone","Kajgaon","Kanade","Kanasare","Kanhegaon","Kanhere","Karade","Karkhede","Kelzar","Khapa","Khirde","Kolwad","Kothali","Kube","Lahanu"],
  'जळगाव': ["Amode bk","Asoda","Avar","Avhane","Beli","Bhadale","Bhadgaon","Bhavsar","Bhokarbari","Bhokar","Bodkha","Chahardi","Chikhali","Chinchkhede bk","Chinchkhede kh","Chorwad","Dahiwad","Dapori","Dhasala","Dheku","Dhekarmohe","Dhulwad","Ekdara","Ekrukhi","Erandol","Fulgaon","Gaulkhede","Gavhane","Gidhade","Golegaon","Gondi","Gothane","Hadkhede","Hajipura","Hingone","Itkarkhede","Jagdali","Janori","Jawkhede","Junone","Kajgaon","Kanade","Kanasare","Kanhegaon","Kanhere","Karade","Karkhede","Karwad","Kasarkhede","Kelzar","Khamkhede","Khandbara","Khapa","Khatgaon","Khirde","Kinhi","Kolwad","Kothali","Kukadi","Limbe","Londhe","Loni"],
  'जामनेर': ["Ambilhol","Betawad bk","Betawad kh","Bhagdare","Bharadi","Bhilali","Bhokar","Bhortek","Bodhegaon","Bodwad","Bohardi","Borkheda bk","Borkheda kh","Bramhangaon","Chahardi","Chandgaon","Chikhali","Chinchkhede","Chorwad","Dahiwad bk","Dahiwad kh","Dapori bk","Dapori kh","Dharangaon","Dheku","Dhekarmohe","Dhondmal","Dorkhede","Ekdara","Ekrukhi","Fafore","Gavhane","Gidhade","Golegaon","Gondur","Gothane","Hadkhede","Hajipura","Harankhede","Hatgaon","Hingone bk","Hingone kh","Itkarkhede","Jagdali","Jamner","Janori","Janwe","Jawkhede","Junone","Kajgaon","Kanade","Kanasare","Kanhegaon","Kanhere","Karade","Karkhede","Karwad","Kasarkhede","Kelzar","Khamkhede","Khandala","Khapa","Khirde","Kinhi","Kolwad","Kothali","Kukadi","Limbe","Londhe","Loni bk","Loni kh","Mahore","Mandal bk","Mandal kh","Mangrul","Manjare","Mehargaon","Mhasave bk","Mhasave kh","Mohadi","Mungse","Nandgaon","Nanduri","Nandwad","Natephal","Nevarge","Nimbhore bk","Nimbhore kh","Nisardi","Ondhe","Pahalgaon","Palaskhede","Pangri","Pimpalgaon bk","Pimpalgaon kh","Pimparkhed","Rajur","Rohile","Sagwad","Savada","Savkhede","Shelave","Shelwad","Shendurwade","Shevri","Shirawade","Shirsad"],
  'मुक्ताईनगर': ["Anturli","Belaswadi","Bhota","Bodwad","Borkheda","Brahmanpuri","Chahardi","Chandgaon","Chikhali","Chinchkhede","Chorwad","Dahiwad bk","Dahiwad kh","Dapori","Dhabne","Dhanore","Dheku","Dharangaon","Dhondmal","Ekdara","Ekrukhi","Fafore","Gavhane","Gidhade","Golegaon","Gondur","Gothane","Hadkhede","Harankhede","Hingone","Jagdali","Janori","Janwe","Jawkhede","Junone","Kajgaon","Kanade","Kanasare","Kanhegaon","Kanhere","Karade","Karkhede","Karwad","Kasarkhede","Kelzar","Khamkhede","Khapa","Khirde","Kinhi","Kolwad","Kothali","Kukadi","Limbe","Londhe","Loni","Mahore","Mandal","Mangrul","Mehargaon","Mhasave"],
  'पाचोरा': ["Akhatwada","Anturli bk.p.p.","Anturli kh. p.o.","Anturli kh. p.p.","Asankhede bk.","Asankhede kh.","Avhane bk.","Avhane kh.","Babhulgaon bk.","Babhulgaon kh.","Bamhane bk.","Bamhane kh.","Bhadale","Bhadgaon","Bhalod","Bhamkhede bk.","Bhamkhede kh.","Bhandari bk.","Bhandari kh.","Bhave","Bhilwad","Bhokarbari","Bhokar","Bodwad bk.","Bodwad kh.","Borkhede bk.","Borkhede kh.","Bramhangaon","Chahardi bk.","Chahardi kh.","Chandgaon bk.","Chandgaon kh.","Chikhali bk.","Chikhali kh.","Chinchkhede bk.","Chinchkhede kh.","Chorwad bk.","Chorwad kh.","Dahiwad bk.","Dahiwad kh.","Dapori bk.","Dapori kh.","Dhabne bk.","Dhabne kh.","Dhanore bk.","Dhanore kh.","Dheku bk.","Dheku kh.","Dharangaon bk.","Dharangaon kh.","Dhondmal bk.","Dhondmal kh.","Ekdara bk.","Ekdara kh.","Ekrukhi bk.","Ekrukhi kh.","Fafore bk.","Fafore kh.","Gavhane bk.","Gavhane kh.","Gidhade bk.","Gidhade kh.","Golegaon bk.","Golegaon kh.","Gondur bk.","Gondur kh.","Gothane bk.","Gothane kh.","Hadkhede bk.","Hadkhede kh.","Harankhede bk.","Harankhede kh.","Hingone bk.","Hingone kh.","Jagdali bk.","Jagdali kh.","Janori bk.","Janori kh.","Janwe bk.","Janwe kh.","Jawkhede bk.","Jawkhede kh.","Junone bk.","Junone kh.","Kajgaon bk.","Kajgaon kh.","Kanade bk.","Kanade kh.","Kanasare bk.","Kanasare kh.","Kanhegaon bk.","Kanhegaon kh.","Kanhere bk.","Kanhere kh.","Karade bk.","Karade kh.","Karkhede bk.","Karkhede kh."],
  'पारोळा': ["Adgaon","Ambapimpri","Bahadarpur","Bahute","Bhabalenag","Bhilali","Bhokarbari","Bholane","Bhondon digar","Bodarde","Bole","Chahutre","Chikhlod bk.","Chorwad","Dalwel","Devagaon","Dholi","Dulpimpri","Hanumantkhede","Hirapur","Indhave","Itner","Jirali","Jogalkhede","Kanhere","Kankaraj","Karadi","Karanji bk.","Karmad bk.","Karmad kh.","Khedidhok","Kholasar","Kolpimpri","Loni bk.","Loni kh.","Loni sin","Mahalpur","Mangrul","Mehu","Mhasave","Mohadi","Mondale p.u.","Mondhale p.a.","Morfal","Mundane p.a.","Mundane p.u.","Nagaon","Palaskhede bk.","Palaskhede sim","Pimpalkhotha","Pimpri p.u.","Popatnagar","Rajwad","Ratale","Ratnapimpri","Sangvi","Sarve bk.","Savakhede ma.","Savakhede turk","Savarkhede","Savarkhede h","Shelave bk.","Shelave kh.","Shevage Bk.","Shevage p.b.","Shirasmani","Shirsode","Shivare digar","Subgavan p.a.","Sumthane","Tamaswadi","Tardi","Tarwade kh.","Tehu","Titavi","Toli","Udnidigar","Undirkhede","Vaghra","Vasantnagar","Vasantwadi","Velhane kh.","Vichkhede"],
  'रावेर': ["Ahirwadi","Ainpur","Ajanad","Ajande","Ambhode bk.","Andalwadi","Atwade","Bakshipur","Balwadi","Bhatkheda","Bhokari","Bhor","Chinawal","Dasanoor","Dhamodi","Dhurkhede","Dodhe","Gahukhede","Gate","Gaulkhede","Janori","Jinsi","Kalmode","Kandwel","Karjod","Kerhale bk.","Kerhale kh.","Khanapur","Khirdi bk","Khirdi kh","Khirode. Pra.Raver","Khirode. Pra.Yawal","Khirwad","Kochoor bk.","Kochoor kh.","Kolode","Kumbharkhede","Kusumbe bk.","Kusumbe kh.","Lohare","Mangalwadi","Mangi","MANGRUL","Maskawad bk.","Maskawad kh.","Maskawad sim","Mohamandali","Morgaon bk.","Morgaon kh.","Munjalwadi","Nandurkhede","Nehete","Nimbhore Bk.","Nimbhore sim","Nimbol","Nimdya","Nirul","Padale bk.","Padale kh","Pal","Patondi","Pimpri","Punkhede","Puri","Raipur","Ramjipur","Rangaon","Rasalpur","Rembhote","Rozode","Sahastraling","Savkhede bk.","Savkhede kh.","Shindkheda","Shingadi","Singat","Sudgaon","Sulwadi","Sunode","Tamaswadi","Tandalwadi","Taskhede","Therode","Thorgavhan","Udhali bk.","Udhali kh.","Utkheda","Vitve","Vivare bk.","Vivare kh","Wadgaon","Waghadi","Waghod","Waghode bk","Waghode kh"],
  'यावल': ["Adgaon","Amoda","Anjale","Atrawal","Bamnod","Bhalod","Bhalshiv","Borale","Borawal bru.","Borawal khu.","Borkheda kh","Borkhede bru.","Chikhali bru.","Chikhali kh","Chincholi","Chitoda","Chunchale","D. kathora","Dahigaon","Dambhurni","Dongaon","Duskheda","Gadrya","Giradgaon","Hambardi","Hingona","Kasarkheda","Kasava","Kingaon bru.","Kingaon kh","Kolwad","Korpawali","Kosagaon","Mahekhede","Malod","Manwel","Marul","Mhaisawadi","Moharale","Naigaon","Navare","Nhavi pr. adawad","Nhavi-pp-yawal","Nimgaon","Padalse","Parasade","Pilode bru.","Pilode khu.","Pimpari","Pimparud","Rajora","Sakali","Sangavi bru.","Sangavi khu.","Satod pr yawal","Savkhedasim","Shiragad","Shirsad","Takarkhede","Thorgavhan","Untawad","Vadhode Pr. Savada","Vadhode Pr. Yawal","Vadri khu.","Vanoli","Viravali","Viroda"],
};
const FIN_YEARS = ['2025-26', '2024-25', '2023-24'];

// ── Login levels ────────────────────────────────────────────────────────────
type LoginLevel = 'gp' | 'taluka' | 'district' | 'state';

const LEVELS: { key: LoginLevel; label: string; icon: string; color: string }[] = [
  { key: 'gp',       label: 'ग्रामपंचायत', icon: 'home-city-outline',      color: '#F57C00' },
  { key: 'taluka',   label: 'तालुका',       icon: 'map-marker-radius',       color: '#1565C0' },
  { key: 'district', label: 'जिल्हा',       icon: 'city-variant-outline',    color: '#2E7D32' },
  { key: 'state',    label: 'राज्य',        icon: 'shield-crown-outline',    color: '#6A1B9A' },
];

// ── Demo accounts grouped by level ─────────────────────────────────────────
const DEMO_BY_LEVEL: Record<LoginLevel, { uid: string; pwd: string; label: string }[]> = {
  gp: [
    { uid: 'gramsevak', pwd: '123456', label: 'ग्रामसेवक' },
    { uid: 'employee',  pwd: '123456', label: 'कर कर्मचारी' },
    { uid: 'sarpanch',  pwd: '123456', label: 'सरपंच' },
    { uid: 'citizen',   pwd: '123456', label: 'नागरिक' },
  ],
  taluka: [
    { uid: 'taluka', pwd: '123456', label: 'तालुका अधिकारी' },
  ],
  district: [
    { uid: 'district', pwd: '123456', label: 'जिल्हा अधिकारी' },
  ],
  state: [
    { uid: 'admin', pwd: '123456', label: 'सुपर अॅडमिन' },
  ],
};

// ── Picker helper ───────────────────────────────────────────────────────────
function Picker({
  value, options, onSelect, label,
}: { value: string; options: string[]; onSelect: (v: string) => void; label: string }) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Text style={[pstyles.label, { color: colors.foreground }]}>{label}</Text>
      <TouchableOpacity
        style={[pstyles.btn, { backgroundColor: colors.input, borderColor: colors.border }]}
        onPress={() => setOpen(o => !o)}
        activeOpacity={0.75}
      >
        <Text style={[pstyles.btnText, { color: colors.foreground }]} numberOfLines={1}>{value}</Text>
        <MaterialCommunityIcons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.mutedForeground} />
      </TouchableOpacity>
      {open && (
        <View style={[pstyles.dropdown, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {options.map(opt => (
            <TouchableOpacity
              key={opt}
              style={[pstyles.option, opt === value && { backgroundColor: colors.accent }]}
              onPress={() => { onSelect(opt); setOpen(false); }}
            >
              {opt === value && <MaterialCommunityIcons name="check" size={14} color={colors.primary} />}
              <Text style={[pstyles.optionText, { color: opt === value ? colors.primary : colors.foreground }]}>{opt}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

const pstyles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '600', marginBottom: 6 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 10, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 12 },
  btnText: { fontSize: 14, flex: 1 },
  dropdown: { borderRadius: 10, borderWidth: 1, marginTop: 4, overflow: 'hidden', zIndex: 100 },
  option: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 11, gap: 8 },
  optionText: { fontSize: 14 },
});

// ── Main login screen ───────────────────────────────────────────────────────
export default function LoginScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { login } = useAuth();

  const [level, setLevel] = useState<LoginLevel>('gp');
  const [district, setDistrict] = useState('जळगाव');
  const [taluka, setTaluka] = useState('जामनेर');
  const [gp, setGp] = useState(GPS['जामनेर']?.[0] ?? '');
  const [finYear, setFinYear] = useState('2025-26');
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const talukaList = TALUKAS[district] ?? [];
  const gpList = GPS[taluka] ?? ['(उपलब्ध नाही)'];

  const handleLevelChange = (l: LoginLevel) => {
    setLevel(l);
    setUserId('');
    setPassword('');
  };

  const handleDistrictChange = (d: string) => {
    setDistrict(d);
    const tList = TALUKAS[d] ?? [];
    setTaluka(tList[0] ?? '');
    const gList = GPS[tList[0]] ?? [];
    setGp(gList[0] ?? '');
  };

  const handleTalukaChange = (t: string) => {
    setTaluka(t);
    const gList = GPS[t] ?? [];
    setGp(gList[0] ?? '');
  };

  const handleLogin = async () => {
    if (!userId.trim() || !password.trim()) {
      Alert.alert(M.error, M.fillAllFields);
      return;
    }
    setLoading(true);
    try {
      const result = await login(userId.trim(), password.trim());
      if (result.success) {
        router.replace('/(tabs)/');
      } else {
        Alert.alert(M.error, result.message ?? M.invalidCredentials);
      }
    } catch {
      Alert.alert(M.error, M.loginFailed);
    } finally {
      setLoading(false);
    }
  };

  const topPad = Platform.OS === 'web' ? 67 : insets.top;
  const activeLevel = LEVELS.find(l => l.key === level)!;
  const demoAccounts = DEMO_BY_LEVEL[level];

  return (
    <ScrollView
      style={[styles.scroll, { backgroundColor: '#F57C00' }]}
      contentContainerStyle={{ paddingTop: topPad, paddingBottom: insets.bottom + 24 }}
      keyboardShouldPersistTaps="handled"
    >
      {/* ── App header ── */}
      <View style={styles.header}>
        <Image source={require('@/assets/images/icon.png')} style={styles.logo} />
        <Text style={styles.appTitle}>{M.appTitle}</Text>
        <Text style={styles.appSubtitle}>{M.appSubtitle}</Text>
        <View style={styles.demoBadge}>
          <MaterialCommunityIcons name="information-outline" size={13} color="#F57C00" />
          <Text style={styles.demoBadgeText}>{M.demoMode} चालू आहे</Text>
        </View>
      </View>

      {/* ── Level tabs ── */}
      <View style={styles.levelTabsRow}>
        {LEVELS.map(l => (
          <TouchableOpacity
            key={l.key}
            style={[
              styles.levelTab,
              level === l.key && { backgroundColor: l.color },
              level !== l.key && { backgroundColor: 'rgba(255,255,255,0.2)' },
            ]}
            onPress={() => handleLevelChange(l.key)}
            activeOpacity={0.75}
          >
            <MaterialCommunityIcons name={l.icon as any} size={18} color={level === l.key ? '#fff' : 'rgba(255,255,255,0.85)'} />
            <Text style={[styles.levelTabText, { color: level === l.key ? '#fff' : 'rgba(255,255,255,0.85)' }]}>
              {l.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ── Login card ── */}
      <View style={[styles.card, { backgroundColor: colors.card }]}>

        {/* Level badge */}
        <View style={[styles.levelBadge, { backgroundColor: `${activeLevel.color}15`, borderColor: `${activeLevel.color}40` }]}>
          <MaterialCommunityIcons name={activeLevel.icon as any} size={16} color={activeLevel.color} />
          <Text style={[styles.levelBadgeText, { color: activeLevel.color }]}>
            {activeLevel.label} लॉगिन
          </Text>
        </View>

        {/* ── Location section ── */}
        {level !== 'state' && (
          <>
            <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>स्थान माहिती</Text>

            {/* District — shown for all non-state levels */}
            <View style={styles.row}>
              <View style={styles.half}>
                <Picker value={district} options={DISTRICTS} onSelect={handleDistrictChange} label={M.district} />
              </View>
              <View style={styles.half}>
                <Picker value={finYear} options={FIN_YEARS} onSelect={setFinYear} label={M.financialYear} />
              </View>
            </View>

            {/* Taluka — shown for taluka + GP levels */}
            {(level === 'taluka' || level === 'gp') && (
              <View style={styles.row}>
                <View style={styles.half}>
                  <Picker value={taluka} options={talukaList} onSelect={handleTalukaChange} label={M.taluka} />
                </View>
                {/* GP — shown only for GP level */}
                {level === 'gp' ? (
                  <View style={styles.half}>
                    <Picker value={gp} options={gpList} onSelect={setGp} label={M.gramPanchayat} />
                  </View>
                ) : (
                  <View style={styles.half} />
                )}
              </View>
            )}

            {/* District-level: show a note about jurisdiction */}
            {level === 'district' && (
              <View style={[styles.noteBox, { backgroundColor: '#E3F2FD', borderColor: '#90CAF9' }]}>
                <MaterialCommunityIcons name="information-outline" size={14} color="#1565C0" />
                <Text style={styles.noteText}>
                  जिल्हा अधिकारी संपूर्ण <Text style={{ fontWeight: '700' }}>{district}</Text> जिल्ह्यातील सर्व तालुका व ग्रामपंचायती पाहू शकतात.
                </Text>
              </View>
            )}

            {/* Taluka-level: show note */}
            {level === 'taluka' && (
              <View style={[styles.noteBox, { backgroundColor: '#E8F5E9', borderColor: '#A5D6A7' }]}>
                <MaterialCommunityIcons name="information-outline" size={14} color="#2E7D32" />
                <Text style={styles.noteText}>
                  तालुका अधिकारी <Text style={{ fontWeight: '700' }}>{taluka}</Text> तालुक्यातील सर्व ग्रामपंचायती पाहू शकतात.
                </Text>
              </View>
            )}

            <View style={[styles.divider, { backgroundColor: colors.border }]} />
          </>
        )}

        {/* ── Credentials ── */}
        <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>लॉगिन माहिती</Text>

        <Text style={[styles.label, { color: colors.foreground }]}>{M.userId}</Text>
        <TextInput
          style={[styles.input, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
          value={userId}
          onChangeText={setUserId}
          placeholder={M.enterUserId}
          placeholderTextColor={colors.mutedForeground}
          autoCapitalize="none"
          autoCorrect={false}
        />

        <Text style={[styles.label, { color: colors.foreground }]}>{M.password}</Text>
        <View style={styles.passwordRow}>
          <TextInput
            style={[styles.passwordInput, { backgroundColor: colors.input, borderColor: colors.border, color: colors.foreground }]}
            value={password}
            onChangeText={setPassword}
            placeholder={M.enterPassword}
            placeholderTextColor={colors.mutedForeground}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
          />
          <TouchableOpacity
            style={[styles.eyeBtn, { backgroundColor: colors.input, borderColor: colors.border }]}
            onPress={() => setShowPassword(v => !v)}
          >
            <MaterialCommunityIcons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[styles.loginBtn, { backgroundColor: activeLevel.color }, loading && { opacity: 0.7 }]}
          onPress={handleLogin}
          disabled={loading}
          activeOpacity={0.8}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <MaterialCommunityIcons name="login" size={20} color="#fff" />
              <Text style={styles.loginBtnText}>{M.login}</Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={styles.forgotBtn}>
          <Text style={[styles.forgotText, { color: activeLevel.color }]}>{M.forgotPassword}</Text>
        </TouchableOpacity>

        {/* ── Demo accounts for this level ── */}
        <View style={[styles.demoBox, { backgroundColor: '#FFF3E0', borderColor: '#FFB74D' }]}>
          <View style={styles.demoTitleRow}>
            <MaterialCommunityIcons name="shield-account-outline" size={14} color="#E65100" />
            <Text style={styles.demoTitle}>{activeLevel.label} डेमो खाती:</Text>
          </View>
          {demoAccounts.map(({ uid, pwd, label }) => (
            <TouchableOpacity
              key={uid}
              style={styles.demoRow}
              onPress={() => { setUserId(uid); setPassword(pwd); }}
            >
              <MaterialCommunityIcons name="account-circle-outline" size={14} color="#E65100" />
              <Text style={styles.demoCredentials}>{uid} / {pwd}</Text>
              <View style={[styles.demoRoleBadge, { backgroundColor: `${activeLevel.color}18` }]}>
                <Text style={[styles.demoRole, { color: activeLevel.color }]}>{label}</Text>
              </View>
            </TouchableOpacity>
          ))}
          {/* Show all levels hint */}
          <View style={[styles.allDemoHint, { borderTopColor: '#FFB74D' }]}>
            <Text style={styles.allDemoHintText}>सर्व स्तरांचे खाते पाहण्यासाठी वरील टॅब बदला ↑</Text>
          </View>
        </View>
      </View>

      <Text style={styles.footer}>{M.appVersion} · ग्रामपंचायत</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  header: { alignItems: 'center', paddingHorizontal: 24, paddingBottom: 16, gap: 6 },
  logo: { width: 72, height: 72, borderRadius: 18, marginBottom: 4 },
  appTitle: { fontSize: 26, fontWeight: '800', color: '#fff', letterSpacing: 0.5 },
  appSubtitle: { fontSize: 13, color: 'rgba(255,255,255,0.9)', textAlign: 'center' },
  demoBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#fff', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  demoBadgeText: { fontSize: 12, color: '#F57C00', fontWeight: '600' },

  levelTabsRow: { flexDirection: 'row', paddingHorizontal: 16, gap: 6, marginBottom: 14 },
  levelTab: { flex: 1, borderRadius: 10, paddingVertical: 8, alignItems: 'center', gap: 3 },
  levelTabText: { fontSize: 11, fontWeight: '700', textAlign: 'center' },

  card: { marginHorizontal: 16, borderRadius: 20, padding: 20, gap: 10, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 6 },

  levelBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, borderWidth: 1, alignSelf: 'flex-start' },
  levelBadgeText: { fontSize: 13, fontWeight: '700' },

  sectionTitle: { fontSize: 11, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 2 },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 6 },
  divider: { height: 1, marginVertical: 2 },

  noteBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 10, borderRadius: 10, borderWidth: 1 },
  noteText: { fontSize: 12, color: '#1a1a1a', flex: 1, lineHeight: 18 },

  input: { borderRadius: 10, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 14, fontSize: 16 },
  passwordRow: { flexDirection: 'row', gap: 8 },
  passwordInput: { flex: 1, borderRadius: 10, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 14, fontSize: 16 },
  eyeBtn: { width: 50, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },

  loginBtn: { borderRadius: 14, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 6 },
  loginBtnText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  forgotBtn: { alignItems: 'center', paddingVertical: 8 },
  forgotText: { fontSize: 14, fontWeight: '500' },

  demoBox: { borderRadius: 12, borderWidth: 1, padding: 12, gap: 7 },
  demoTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  demoTitle: { fontSize: 12, fontWeight: '700', color: '#E65100' },
  demoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  demoCredentials: { fontSize: 13, color: '#BF360C', fontWeight: '600', flex: 1 },
  demoRoleBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 20 },
  demoRole: { fontSize: 11, fontWeight: '700' },
  allDemoHint: { borderTopWidth: 1, paddingTop: 7, marginTop: 2 },
  allDemoHintText: { fontSize: 11, color: '#E65100', textAlign: 'center' },

  footer: { textAlign: 'center', color: 'rgba(255,255,255,0.7)', fontSize: 12, marginTop: 16 },
});
