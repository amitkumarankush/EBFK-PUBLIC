/**
 * EBFK-PUBLIC — India States & Cities Directory + Location Detection Helper
 * Provides canonical State -> City cascading lists across all 28 States & 8 Union Territories,
 * reverse-geocoding normalization, and browser geolocation detection helpers.
 */
(function () {
  'use strict';

  const STATES_AND_CITIES = {
    'Andhra Pradesh': [
      'Adoni', 'Amalapuram', 'Anakapalle', 'Anantapur', 'Bapatla', 'Bhimavaram', 'Chittoor',
      'Dharmavaram', 'Eluru', 'Gudivada', 'Guntur', 'Hindupur', 'Kadapa', 'Kakinada',
      'Kurnool', 'Machilipatnam', 'Madanapalle', 'Nandyal', 'Narasaraopet', 'Nellore',
      'Ongole', 'Parvathipuram', 'Proddatur', 'Rajahmundry', 'Srikakulam', 'Tadepalligudem',
      'Tenali', 'Tirupati', 'Vijayawada', 'Visakhapatnam', 'Vizianagaram'
    ],
    'Arunachal Pradesh': [
      'Along', 'Anini', 'Basar', 'Bomdila', 'Changlang', 'Daporijo', 'Hawai', 'Itanagar',
      'Khonsa', 'Koloriang', 'Naharlagun', 'Namsai', 'Pasighat', 'Roing', 'Seppa',
      'Tawang', 'Tezu', 'Yingkiong', 'Ziro'
    ],
    'Assam': [
      'Barpeta', 'Bongaigaon', 'Dhemaji', 'Dhubri', 'Dibrugarh', 'Diphu', 'Goalpara',
      'Golaghat', 'Guwahati', 'Haflong', 'Hailakandi', 'Hojai', 'Jorhat', 'Karimganj',
      'Kokrajhar', 'Lakhimpur', 'Majuli', 'Mangaldoi', 'Morigaon', 'Nagaon', 'Nalbari',
      'North Lakhimpur', 'Silchar', 'Sivasagar', 'Sonitpur', 'Tezpur', 'Tinsukia', 'Udalguri'
    ],
    'Bihar': [
      'Araria', 'Arrah', 'Arwal', 'Aurangabad', 'Banka', 'Begusarai', 'Bettiah', 'Bhabua',
      'Bhagalpur', 'Bihar Sharif', 'Bikramganj', 'Buxar', 'Chhapra', 'Danapur', 'Darbhanga',
      'Dehri', 'Forbesganj', 'Gaya', 'Gopalganj', 'Hajipur', 'Jamui', 'Jehanabad', 'Katihar',
      'Khagaria', 'Kishanganj', 'Lakhisarai', 'Madhepura', 'Madhubani', 'Motihari', 'Munger',
      'Muzaffarpur', 'Nawada', 'Patna', 'Phulwari Sharif', 'Purnia', 'Raxaul', 'Saharsa',
      'Samastipur', 'Sasaram', 'Sheikhpura', 'Sheohar', 'Sitamarhi', 'Siwan', 'Supaul', 'Vaishali'
    ],
    'Chhattisgarh': [
      'Ambikapur', 'Balod', 'Baloda Bazar', 'Balrampur', 'Bemetara', 'Bhilai', 'Bijapur',
      'Bilaspur', 'Dantewada', 'Dhamtari', 'Durg', 'Gariaband', 'Jagdalpur', 'Janjgir',
      'Jashpur', 'Kabirdham', 'Kanker', 'Kawardha', 'Kondagaon', 'Korba', 'Koriya',
      'Mahasamund', 'Mungeli', 'Narayanpur', 'Raigarh', 'Raipur', 'Rajnandgaon', 'Sukma', 'Surajpur'
    ],
    'Goa': [
      'Bicholim', 'Canacona', 'Curchorem', 'Mapusa', 'Margao', 'Mormugao', 'Panaji',
      'Pernem', 'Ponda', 'Quepem', 'Sanguem', 'Sanquelim', 'Valpoi', 'Vasco da Gama'
    ],
    'Gujarat': [
      'Ahmedabad', 'Amreli', 'Anand', 'Aravalli', 'Bharuch', 'Bhavnagar', 'Bhuj', 'Botad',
      'Chhota Udaipur', 'Dahod', 'Deesa', 'Dwarka', 'Gandhidham', 'Gandhinagar', 'Godhra',
      'Gondal', 'Himatnagar', 'Jamnagar', 'Jetpur', 'Junagadh', 'Kalol', 'Khambhalia',
      'Kheda', 'Mehsana', 'Modasa', 'Morbi', 'Nadiad', 'Navsari', 'Palanpur', 'Patan',
      'Porbandar', 'Rajkot', 'Rajpipla', 'Sanand', 'Surat', 'Surendranagar', 'Vadodara',
      'Valsad', 'Vapi', 'Veraval', 'Vyara'
    ],
    'Haryana': [
      'Ambala', 'Bahadurgarh', 'Ballabgarh', 'Bhiwani', 'Charkhi Dadri', 'Faridabad',
      'Fatehabad', 'Gurugram', 'Hisar', 'Jhajjar', 'Jind', 'Kaithal', 'Karnal', 'Kurukshetra',
      'Mahendragarh', 'Manesar', 'Narnaul', 'Nuh', 'Palwal', 'Panchkula', 'Panipat',
      'Rewari', 'Rohtak', 'Sirsa', 'Sonipat', 'Thanesar', 'Yamunanagar'
    ],
    'Himachal Pradesh': [
      'Baddi', 'Bilaspur', 'Chamba', 'Dalhousie', 'Dharamshala', 'Hamirpur', 'Kangra',
      'Keylong', 'Kullu', 'Manali', 'Mandi', 'Nahan', 'Palampur', 'Paonta Sahib', 'Rampur',
      'Reckong Peo', 'Shimla', 'Solan', 'Sundernagar', 'Una'
    ],
    'Jharkhand': [
      'Adityapur', 'Bokaro Steel City', 'Chaibasa', 'Chatra', 'Daltonganj', 'Deoghar',
      'Dhanbad', 'Dumka', 'Garhwa', 'Giridih', 'Godda', 'Gumla', 'Hazaribagh', 'Jamshedpur',
      'Jamtara', 'Khunti', 'Koderma', 'Latehar', 'Lohardaga', 'Madhupur', 'Medininagar',
      'Pakur', 'Phusro', 'Ramgarh', 'Ranchi', 'Sahibganj', 'Seraikela', 'Simdega'
    ],
    'Karnataka': [
      'Bagalkot', 'Ballari', 'Belagavi', 'Bengaluru', 'Bidar', 'Chamarajanagar',
      'Chikkaballapur', 'Chikkamagaluru', 'Chitradurga', 'Davanagere', 'Dharwad', 'Gadag',
      'Hassan', 'Haveri', 'Hosapete', 'Hubballi', 'Kalaburagi', 'Karwar', 'Kolar', 'Koppal',
      'Madikeri', 'Mandya', 'Mangaluru', 'Mysuru', 'Raichur', 'Ramanagara', 'Shivamogga',
      'Tumakuru', 'Udupi', 'Vijayapura', 'Yadgir'
    ],
    'Kerala': [
      'Alappuzha', 'Changanassery', 'Chengannur', 'Cherthala', 'Ernakulam', 'Guruvayur',
      'Idukki', 'Kalpetta', 'Kannur', 'Kasaragod', 'Kayamkulam', 'Kochi', 'Kollam',
      'Kottayam', 'Kozhikode', 'Malappuram', 'Manjeri', 'Munnar', 'Neyyattinkara', 'Palakkad',
      'Pathanamthitta', 'Payyanur', 'Perinthalmanna', 'Ponnani', 'Shoranur', 'Thalassery',
      'Thiruvananthapuram', 'Thodupuzha', 'Thrissur', 'Tirur', 'Vatakara', 'Wayanad'
    ],
    'Madhya Pradesh': [
      'Agar Malwa', 'Alirajpur', 'Anuppur', 'Ashoknagar', 'Balaghat', 'Barwani', 'Betul',
      'Bhind', 'Bhopal', 'Burhanpur', 'Chhatarpur', 'Chhindwara', 'Damoh', 'Datia', 'Dewas',
      'Dhar', 'Dindori', 'Guna', 'Gwalior', 'Harda', 'Hoshangabad', 'Indore', 'Itarsi',
      'Jabalpur', 'Jhabua', 'Katni', 'Khandwa', 'Khargone', 'Mandla', 'Mandsaur', 'Morena',
      'Narmadapuram', 'Narsinghpur', 'Neemuch', 'Niwari', 'Panna', 'Pithampur', 'Raisen',
      'Rajgarh', 'Ratlam', 'Rewa', 'Sagar', 'Satna', 'Sehore', 'Seoni', 'Shahdol',
      'Shajapur', 'Sheopur', 'Shivpuri', 'Sidhi', 'Singrauli', 'Tikamgarh', 'Ujjain',
      'Umaria', 'Vidisha'
    ],
    'Maharashtra': [
      'Ahilyanagar', 'Ahmednagar', 'Akola', 'Alibag', 'Amravati', 'Aurangabad', 'Baramati',
      'Beed', 'Bhandara', 'Bhiwandi', 'Bhusawal', 'Buldhana', 'Chandrapur',
      'Chhatrapati Sambhajinagar', 'Dhule', 'Dombivli', 'Gadchiroli', 'Gondia', 'Hingoli',
      'Ichalkaranji', 'Jalgaon', 'Jalna', 'Kalyan', 'Karad', 'Kolhapur', 'Latur', 'Malegaon',
      'Mira-Bhayandar', 'Mumbai', 'Nagpur', 'Nanded', 'Nandurbar', 'Nashik', 'Navi Mumbai',
      'Osmanabad', 'Palghar', 'Panvel', 'Parbhani', 'Pimpri-Chinchwad', 'Pune', 'Ratnagiri',
      'Sangli', 'Satara', 'Sindhudurg', 'Solapur', 'Thane', 'Ulhasnagar', 'Vasai-Virar',
      'Wardha', 'Washim', 'Yavatmal'
    ],
    'Manipur': [
      'Bishnupur', 'Chandel', 'Churachandpur', 'Imphal', 'Jiribam', 'Kakching', 'Kamjong',
      'Kangpokpi', 'Noney', 'Pherzawl', 'Senapati', 'Tamenglong', 'Tengnoupal', 'Thoubal', 'Ukhrul'
    ],
    'Meghalaya': [
      'Baghmara', 'Jowai', 'Khliehriat', 'Mawkyrwat', 'Nongpoh', 'Nongstoin', 'Resubelpara',
      'Shillong', 'Tura', 'Williamnagar'
    ],
    'Mizoram': [
      'Aizawl', 'Champhai', 'Hnahthial', 'Khawzawl', 'Kolasib', 'Lawngtlai', 'Lunglei',
      'Mamit', 'Saitual', 'Serchhip', 'Siaha'
    ],
    'Nagaland': [
      'Chumoukedima', 'Dimapur', 'Kiphire', 'Kohima', 'Longleng', 'Mokokchung', 'Mon',
      'Niuland', 'Noklak', 'Peren', 'Phek', 'Shamator', 'Tseminyu', 'Tuensang', 'Wokha', 'Zunheboto'
    ],
    'Odisha': [
      'Angul', 'Balangir', 'Balasore', 'Bargarh', 'Baripada', 'Berhampur', 'Bhadrak',
      'Bhawanipatna', 'Bhubaneswar', 'Boudh', 'Cuttack', 'Deogarh', 'Dhenkanal', 'Gajapati',
      'Jagatsinghpur', 'Jajpur', 'Jeypore', 'Jharsuguda', 'Kalahandi', 'Kandhamal',
      'Kendrapara', 'Keonjhar', 'Khordha', 'Koraput', 'Malkangiri', 'Nabarangpur', 'Nayagarh',
      'Nuapada', 'Paradip', 'Paralakhemundi', 'Phulbani', 'Puri', 'Rayagada', 'Rourkela',
      'Sambalpur', 'Sonepur', 'Sundargarh', 'Talcher'
    ],
    'Punjab': [
      'Abohar', 'Amritsar', 'Barnala', 'Batala', 'Bathinda', 'Faridkot', 'Fatehgarh Sahib',
      'Fazilka', 'Firozpur', 'Gurdaspur', 'Hoshiarpur', 'Jalandhar', 'Kapurthala', 'Khanna',
      'Ludhiana', 'Malerkotla', 'Mansa', 'Moga', 'Mohali', 'Muktsar', 'Pathankot', 'Patiala',
      'Phagwara', 'Rajpura', 'Rupnagar', 'Sangrur', 'Tarn Taran', 'Zirakpur'
    ],
    'Rajasthan': [
      'Ajmer', 'Alwar', 'Anupgarh', 'Balotra', 'Banswara', 'Baran', 'Barmer', 'Beawar',
      'Bharatpur', 'Bhilwara', 'Bhiwadi', 'Bikaner', 'Bundi', 'Chittorgarh', 'Churu',
      'Dausa', 'Deeg', 'Dholpur', 'Didwana', 'Dungarpur', 'Hanumangarh', 'Jaipur',
      'Jaisalmer', 'Jalore', 'Jhalawar', 'Jhunjhunu', 'Jodhpur', 'Karauli', 'Kekri',
      'Kishangarh', 'Kota', 'Kotputli', 'Makrana', 'Nagaur', 'Neem Ka Thana', 'Pali',
      'Phalodi', 'Pratapgarh', 'Rajsamand', 'Salumber', 'Sanchore', 'Sawai Madhopur',
      'Shahpura', 'Sikar', 'Sirohi', 'Sri Ganganagar', 'Sujangarh', 'Tonk', 'Udaipur'
    ],
    'Sikkim': ['Gangtok', 'Gyalshing', 'Mangan', 'Namchi', 'Pakyong', 'Soreng'],
    'Tamil Nadu': [
      'Ambur', 'Ariyalur', 'Chengalpattu', 'Chennai', 'Coimbatore', 'Cuddalore', 'Dharmapuri',
      'Dindigul', 'Erode', 'Hosur', 'Kallakurichi', 'Kanchipuram', 'Kanniyakumari', 'Karur',
      'Krishnagiri', 'Kumbakonam', 'Madurai', 'Mayiladuthurai', 'Nagapattinam', 'Nagercoil',
      'Namakkal', 'Neyveli', 'Ooty', 'Perambalur', 'Pollachi', 'Pudukkottai', 'Rajapalayam',
      'Ramanathapuram', 'Ranipet', 'Salem', 'Sivaganga', 'Sivakasi', 'Tambaram', 'Tenkasi',
      'Thanjavur', 'Theni', 'Thoothukudi', 'Tiruchirappalli', 'Tirunelveli', 'Tirupathur',
      'Tiruppur', 'Tiruvallur', 'Tiruvannamalai', 'Tiruvarur', 'Vellore', 'Viluppuram', 'Virudhunagar'
    ],
    'Telangana': [
      'Adilabad', 'Bhadradri Kothagudem', 'Hanamkonda', 'Hyderabad', 'Jagtial', 'Jangaon',
      'Jayashankar Bhupalpally', 'Jogulamba Gadwal', 'Kamareddy', 'Karimnagar', 'Khammam',
      'Komaram Bheem', 'Mahabubabad', 'Mahabubnagar', 'Mancherial', 'Medak', 'Medchal',
      'Miryalaguda', 'Mulugu', 'Nagarkurnool', 'Nalgonda', 'Narayanpet', 'Nirmal', 'Nizamabad',
      'Peddapalli', 'Rajanna Sircilla', 'Ramagundam', 'Rangareddy', 'Sangareddy', 'Secunderabad',
      'Siddipet', 'Suryapet', 'Vikarabad', 'Wanaparthy', 'Warangal', 'Yadadri Bhuvanagiri'
    ],
    'Tripura': [
      'Agartala', 'Ambassa', 'Belonia', 'Bishramganj', 'Dharmanagar', 'Kailashahar',
      'Khowai', 'Kumarghat', 'Sonamura', 'Udaipur'
    ],
    'Uttar Pradesh': [
      'Agra', 'Aligarh', 'Ambedkar Nagar', 'Amethi', 'Amroha', 'Auraiya', 'Ayodhya', 'Azamgarh',
      'Baghpat', 'Bahraich', 'Ballia', 'Balrampur', 'Banda', 'Barabanki', 'Bareilly', 'Basti',
      'Bhadohi', 'Bijnor', 'Budaun', 'Bulandshahr', 'Chandauli', 'Chitrakoot', 'Deoria', 'Etah',
      'Etawah', 'Farrukhabad', 'Fatehpur', 'Firozabad', 'Gautam Buddha Nagar', 'Ghaziabad',
      'Ghazipur', 'Gonda', 'Gorakhpur', 'Greater Noida', 'Hamirpur', 'Hapur', 'Hardoi', 'Hathras',
      'Jalaun', 'Jaunpur', 'Jhansi', 'Kannauj', 'Kanpur', 'Kasganj', 'Kaushambi', 'Kushinagar',
      'Lakhimpur Kheri', 'Lalitpur', 'Lucknow', 'Maharajganj', 'Mahoba', 'Mainpuri', 'Mathura',
      'Mau', 'Meerut', 'Mirzapur', 'Moradabad', 'Muzaffarnagar', 'Noida', 'Orai', 'Pilibhit',
      'Pratapgarh', 'Prayagraj', 'Raebareli', 'Rampur', 'Saharanpur', 'Sambhal', 'Sant Kabir Nagar',
      'Shahjahanpur', 'Shamli', 'Shravasti', 'Siddharthnagar', 'Sitapur', 'Sonbhadra', 'Sultanpur',
      'Unnao', 'Varanasi'
    ],
    'Uttarakhand': [
      'Almora', 'Bageshwar', 'Champawat', 'Dehradun', 'Gopeshwar', 'Haldwani', 'Haridwar',
      'Kashipur', 'Kotdwar', 'Mussoorie', 'Nainital', 'New Tehri', 'Pauri', 'Pithoragarh',
      'Ramnagar', 'Rishikesh', 'Roorkee', 'Rudraprayag', 'Rudrapur', 'Srinagar',
      'Udham Singh Nagar', 'Uttarkashi'
    ],
    'West Bengal': [
      'Alipurduar', 'Asansol', 'Balurghat', 'Bankura', 'Barasat', 'Bardhaman', 'Barrackpore',
      'Berhampore', 'Bidhannagar', 'Birbhum', 'Bishnupur', 'Chinsurah', 'Cooch Behar',
      'Darjeeling', 'Durgapur', 'Haldia', 'Hooghly', 'Howrah', 'Jalpaiguri', 'Jhargram',
      'Kalimpong', 'Kharagpur', 'Kolkata', 'Krishnanagar', 'Malda', 'Medinipur', 'Murshidabad',
      'Nabadwip', 'Nadia', 'Purulia', 'Raiganj', 'Raniganj', 'Serampore', 'Siliguri', 'Suri', 'Tamluk'
    ],
    'Andaman and Nicobar Islands': [
      'Car Nicobar', 'Diglipur', 'Mayabunder', 'Port Blair', 'Sri Vijaya Puram'
    ],
    'Chandigarh': ['Chandigarh', 'Manimajra'],
    'Dadra and Nagar Haveli and Daman and Diu': ['Daman', 'Diu', 'Silvassa'],
    'Delhi': [
      'Central Delhi', 'Delhi', 'Dwarka', 'East Delhi', 'Najafgarh', 'Narela', 'New Delhi',
      'North Delhi', 'Rohini', 'Shahdara', 'South Delhi', 'West Delhi'
    ],
    'Jammu and Kashmir': [
      'Anantnag', 'Bandipora', 'Baramulla', 'Budgam', 'Doda', 'Ganderbal', 'Jammu', 'Kathua',
      'Kishtwar', 'Kulgam', 'Kupwara', 'Poonch', 'Pulwama', 'Rajouri', 'Ramban', 'Reasi',
      'Samba', 'Shopian', 'Srinagar', 'Udhampur'
    ],
    'Ladakh': ['Kargil', 'Leh'],
    'Lakshadweep': ['Agatti', 'Amini', 'Andrott', 'Kavaratti', 'Minicoy'],
    'Puducherry': ['Karaikal', 'Mahe', 'Puducherry', 'Yanam']
  };

  const ALL_STATES = Object.keys(STATES_AND_CITIES).sort((a, b) => a.localeCompare(b));

  const STATE_ALIASES = {
    'nct of delhi': 'Delhi',
    'national capital territory of delhi': 'Delhi',
    'delhi ncr': 'Delhi',
    'new delhi': 'Delhi',
    'maharastra': 'Maharashtra',
    'madhya pardesh': 'Madhya Pradesh',
    'utter pradesh': 'Uttar Pradesh',
    'rajsthan': 'Rajasthan',
    'gujrat': 'Gujarat',
    'karnatka': 'Karnataka',
    'jharkand': 'Jharkhand',
    'west bengol': 'West Bengal',
    'tamilnadu': 'Tamil Nadu',
    'orissa': 'Odisha',
    'pondicherry': 'Puducherry',
    'uttaranchal': 'Uttarakhand',
    'andaman & nicobar islands': 'Andaman and Nicobar Islands',
    'andaman & nicobar': 'Andaman and Nicobar Islands',
    'andaman and nicobar': 'Andaman and Nicobar Islands',
    'jammu & kashmir': 'Jammu and Kashmir',
    'dadra & nagar haveli': 'Dadra and Nagar Haveli and Daman and Diu',
    'dadra and nagar haveli': 'Dadra and Nagar Haveli and Daman and Diu',
    'daman & diu': 'Dadra and Nagar Haveli and Daman and Diu',
    'daman and diu': 'Dadra and Nagar Haveli and Daman and Diu',
    'dadra & nagar haveli and daman & diu': 'Dadra and Nagar Haveli and Daman and Diu',
    'telengana': 'Telangana',
    'chhatisgarh': 'Chhattisgarh'
  };

  const CITY_ALIASES = {
    'bangalore': 'Bengaluru',
    'bangalore urban': 'Bengaluru',
    'bangalore rural': 'Bengaluru',
    'bengaluru urban': 'Bengaluru',
    'bengaluru rural': 'Bengaluru',
    'bombay': 'Mumbai',
    'greater mumbai': 'Mumbai',
    'mumbai suburban': 'Mumbai',
    'mumbai city': 'Mumbai',
    'calcutta': 'Kolkata',
    'madras': 'Chennai',
    'greater chennai': 'Chennai',
    'trivandrum': 'Thiruvananthapuram',
    'cochin': 'Kochi',
    'baroda': 'Vadodara',
    'benares': 'Varanasi',
    'banaras': 'Varanasi',
    'allahabad': 'Prayagraj',
    'gurgaon': 'Gurugram',
    'poona': 'Pune',
    'gauhati': 'Guwahati',
    'vizag': 'Visakhapatnam',
    'calicut': 'Kozhikode',
    'panjim': 'Panaji',
    'belgaum': 'Belagavi',
    'bellary': 'Ballari',
    'gulbarga': 'Kalaburagi',
    'hubli': 'Hubballi',
    'hubli-dharwad': 'Hubballi',
    'mangalore': 'Mangaluru',
    'mysore': 'Mysuru',
    'shimoga': 'Shivamogga',
    'tumkur': 'Tumakuru',
    'trichy': 'Tiruchirappalli',
    'trichinopoly': 'Tiruchirappalli',
    'tuticorin': 'Thoothukudi',
    'quilon': 'Kollam',
    'alleppey': 'Alappuzha',
    'trichur': 'Thrissur',
    'palghat': 'Palakkad',
    'cannanore': 'Kannur',
    'simla': 'Shimla',
    'pondicherry': 'Puducherry',
    'faizabad': 'Ayodhya',
    'jubbulpore': 'Jabalpur',
    'cawnpore': 'Kanpur',
    'sri vijayapuram': 'Sri Vijaya Puram'
  };

  function cleanAdminSuffix(value) {
    return String(value ?? '')
      .trim()
      .replace(/\s+(?:Municipal Corporation|Nagar Nigam|Metropolitan Region|Tahsil|Tehsil|Taluka|Sub-District|Division|District|Urban|Rural)$/i, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function toTitleCase(value) {
    return String(value ?? '')
      .trim()
      .replace(/\S+/g, word => {
        if (/^(?:of|and|the|ka|in)$/i.test(word)) return word.toLowerCase();
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      });
  }

  function resolveState(rawState) {
    const cleaned = String(rawState ?? '').trim().replace(/\s+/g, ' ');
    if (!cleaned) return '';
    const lower = cleaned.toLowerCase();
    if (STATE_ALIASES[lower]) return STATE_ALIASES[lower];
    const exact = ALL_STATES.find(s => s.toLowerCase() === lower);
    if (exact) return exact;
    const partial = ALL_STATES.find(s => lower.includes(s.toLowerCase()));
    return partial || '';
  }

  function resolveCity(rawCity, canonicalState) {
    const base = cleanAdminSuffix(rawCity);
    if (!base) return '';
    const lower = base.toLowerCase();

    if (canonicalState === 'Karnataka' && lower === 'bijapur') return 'Vijayapura';

    const aliased = CITY_ALIASES[lower] || base;
    const aliasedLower = aliased.toLowerCase();

    if (canonicalState && STATES_AND_CITIES[canonicalState]) {
      const stateCities = STATES_AND_CITIES[canonicalState];
      const exact = stateCities.find(c => c.toLowerCase() === aliasedLower || c.toLowerCase() === lower);
      if (exact) return exact;
      const contained = stateCities.find(c => aliasedLower.includes(c.toLowerCase()) || c.toLowerCase() === lower.split(',')[0].trim());
      if (contained) return contained;
    }

    // Fallback search across all states if state wasn't matched cleanly
    for (const cities of Object.values(STATES_AND_CITIES)) {
      const hit = cities.find(c => c.toLowerCase() === aliasedLower);
      if (hit) return hit;
    }

    return toTitleCase(aliased);
  }

  function findStateForCity(cityName) {
    const lower = cleanAdminSuffix(cityName).toLowerCase();
    const aliased = (CITY_ALIASES[lower] || lower).toLowerCase();
    if (!aliased) return '';
    const matches = [];
    for (const [state, cities] of Object.entries(STATES_AND_CITIES)) {
      if (cities.some(c => c.toLowerCase() === aliased)) {
        matches.push(state);
      }
    }
    return matches.length === 1 ? matches[0] : (matches[0] || '');
  }

  function normalizeLocation(rawCity, rawState) {
    let state = resolveState(rawState);
    let city = resolveCity(rawCity, state);
    if (!state && city) {
      state = findStateForCity(city);
      if (state) city = resolveCity(city, state);
    }
    return {
      city: city || cleanAdminSuffix(rawCity),
      state: state || String(rawState ?? '').trim()
    };
  }

  async function reverseGeocode(lat, lon, signal) {
    const results = [];

    // 1. OpenStreetMap Nominatim (zoom=14 prioritizes city/district hierarchy in India)
    try {
      const nomUrl = `https://nominatim.openstreetmap.org/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&format=jsonv2&zoom=14&addressdetails=1`;
      const resp = await fetch(nomUrl, {
        signal,
        headers: { 'Accept-Language': 'en' }
      });
      if (resp.ok) {
        const data = await resp.json();
        const addr = data.address || {};
        const candidates = [
          addr.city,
          addr.town,
          addr.municipality,
          addr.state_district,
          addr.county,
          addr.village,
          addr.city_district,
          addr.suburb
        ].filter(Boolean);
        const rawState = addr.state || '';
        const canonicalState = resolveState(rawState);
        // Prefer candidate that matches a known city in the canonical state
        let rawCity = candidates[0] || '';
        if (canonicalState && STATES_AND_CITIES[canonicalState]) {
          const list = STATES_AND_CITIES[canonicalState];
          const preferred = candidates.find(c => {
            const norm = resolveCity(c, canonicalState).toLowerCase();
            return list.some(known => known.toLowerCase() === norm);
          });
          if (preferred) rawCity = preferred;
        }
        if (rawCity || rawState) {
          results.push({
            rawCity,
            rawState,
            area: addr.suburb || addr.neighbourhood || addr.road || addr.town || rawCity
          });
        }
      }
    } catch {}

    // 2. BigDataCloud free CORS client reverse geocode fallback
    if (!results.length || !results[0].rawCity || !results[0].rawState) {
      try {
        const bdcUrl = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&localityLanguage=en`;
        const resp = await fetch(bdcUrl, { signal });
        if (resp.ok) {
          const data = await resp.json();
          const rawCity = data.city || data.locality || '';
          const rawState = data.principalSubdivision || '';
          if (rawCity || rawState) {
            results.push({
              rawCity,
              rawState,
              area: data.locality || rawCity
            });
          }
        }
      } catch {}
    }

    // 3. Photon fallback
    if (!results.length || !results[0].rawCity || !results[0].rawState) {
      try {
        const params = new URLSearchParams({ lat: String(lat), lon: String(lon), limit: '1' });
        const resp = await fetch('https://photon.komoot.io/reverse?' + params, { signal });
        if (resp.ok) {
          const data = await resp.json();
          const props = data.features?.[0]?.properties;
          if (props) {
            results.push({
              rawCity: props.city || props.county || props.district || '',
              rawState: props.state || '',
              area: props.name || props.street || props.district || props.city || ''
            });
          }
        }
      } catch {}
    }

    if (!results.length) return null;

    const mergedRawCity = results.find(r => r.rawCity)?.rawCity || '';
    const mergedRawState = results.find(r => r.rawState)?.rawState || '';
    const mergedArea = results.find(r => r.area)?.area || mergedRawCity;
    const normalized = normalizeLocation(mergedRawCity, mergedRawState);

    return {
      city: normalized.city,
      state: normalized.state,
      rawCity: mergedRawCity,
      rawState: mergedRawState,
      area: mergedArea
    };
  }

  function getBrowserCoordinates(options = {}) {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(Object.assign(new Error('Geolocation is not supported by this browser.'), { code: 'UNSUPPORTED' }));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        resolve,
        err => {
          // Retry with network/Wi-Fi accuracy on timeout or unavailable
          if (err && (err.code === 2 || err.code === 3)) {
            navigator.geolocation.getCurrentPosition(
              resolve,
              reject,
              { enableHighAccuracy: false, timeout: options.fallbackTimeout || 10000, maximumAge: 180000 }
            );
          } else {
            reject(err || new Error('Could not access location.'));
          }
        },
        { enableHighAccuracy: true, timeout: options.highAccuracyTimeout || 8500, maximumAge: 60000 }
      );
    });
  }

  async function detectCurrentLocation(options = {}) {
    const position = await getBrowserCoordinates(options);
    const lat = position.coords.latitude;
    const lon = position.coords.longitude;
    const accuracy = position.coords.accuracy;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const geo = await reverseGeocode(lat, lon, controller.signal);
      if (!geo || (!geo.city && !geo.state)) {
        throw new Error('Could not resolve your city and state from coordinates.');
      }
      return {
        lat,
        lon,
        accuracy,
        city: geo.city,
        state: geo.state,
        area: geo.area
      };
    } finally {
      clearTimeout(timer);
    }
  }

  window.EbfkLocations = {
    STATES_AND_CITIES,
    getStates() {
      return ALL_STATES.slice();
    },
    getCities(state) {
      const canonical = resolveState(state);
      return canonical && STATES_AND_CITIES[canonical]
        ? STATES_AND_CITIES[canonical].slice()
        : [];
    },
    resolveState,
    resolveCity,
    findStateForCity,
    normalizeLocation,
    reverseGeocode,
    detectCurrentLocation
  };
})();
