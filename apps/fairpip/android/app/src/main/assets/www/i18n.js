globalThis.I18N=(()=>{
 const codes=['en','zh-Hant','zh-Hans','ja','ko','de','fr','es','pt-BR','it','ar']
 const names=['English','繁體中文','简体中文','日本語','한국어','Deutsch','Français','Español','Português (BR)','Italiano','العربية']
 const rows=`
subtitle|Offline Backgammon|離線西洋雙陸棋|离线双陆棋|オフライン・バックギャモン|오프라인 백개먼|Backgammon offline|Backgammon hors ligne|Backgammon sin conexión|Gamão offline|Backgammon offline|طاولة الزهر بلا إنترنت
play|Play|開始遊戲|开始游戏|プレイ|플레이|Spielen|Jouer|Jugar|Jogar|Gioca|العب
resume|Resume|繼續棋局|继续棋局|再開|이어하기|Fortsetzen|Reprendre|Continuar|Continuar|Riprendi|متابعة
new|New game|新對局|新对局|新しい対局|새 게임|Neue Partie|Nouvelle partie|Nueva partida|Nova partida|Nuova partita|جولة جديدة
replace|Replace saved game?|覆蓋已存棋局？|覆盖已存棋局？|保存した対局を上書きしますか？|저장된 게임을 바꿀까요?|Partie überschreiben?|Remplacer la partie ?|¿Reemplazar la partida?|Substituir a partida?|Sostituire la partita?|استبدال الجولة المحفوظة؟
two|Pass & Play|同屏雙人|同屏双人|対面プレイ|두 명이 번갈아|Zu zweit|À deux|Dos jugadores|Dois jogadores|In due|لاعبان على جهاز واحد
cpu|Computer|電腦|电脑|コンピュータ|컴퓨터|Computer|Ordinateur|Computadora|Computador|Computer|الحاسوب
daily|Daily puzzle|每日棋題|每日残局|今日の問題|오늘의 문제|Tagesrätsel|Défi du jour|Reto diario|Desafio diário|Sfida del giorno|لغز اليوم
puzzles|Puzzles|戰術棋題|战术残局|戦術問題|전술 문제|Aufgaben|Problèmes|Problemas|Problemas|Problemi|الألغاز
rules|How to play|規則速查|规则速查|遊び方|게임 방법|Spielregeln|Règles du jeu|Cómo jugar|Como jogar|Regole|طريقة اللعب
learn|Interactive lesson|互動教學|互动教学|体験レッスン|체험 수업|Interaktiver Kurs|Tutoriel interactif|Tutorial interactivo|Tutorial interativo|Guida interattiva|درس تفاعلي
settings|Settings|設定|设置|設定|설정|Einstellungen|Réglages|Ajustes|Configurações|Impostazioni|الإعدادات
language|Language|語言|语言|言語|언어|Sprache|Langue|Idioma|Idioma|Lingua|اللغة
privacy|Privacy Policy|隱私權政策|隐私政策|プライバシー|개인정보 처리방침|Datenschutz|Confidentialité|Privacidad|Privacidade|Privacy|سياسة الخصوصية
music|Music|音樂|音乐|音楽|음악|Musik|Musique|Música|Música|Musica|الموسيقى
effects|Sound Effects|音效|音效|効果音|효과음|Toneffekte|Effets sonores|Efectos|Efeitos sonoros|Effetti sonori|المؤثرات الصوتية
opponent|Opponent|對手|对手|対戦相手|상대|Gegner|Adversaire|Rival|Adversário|Avversario|المنافس
board|Board|棋盤|棋盘|ボード|보드|Spielbrett|Plateau|Tablero|Tabuleiro|Tavoliere|اللوح
walnut|Aegean Walnut|愛琴胡桃木|爱琴胡桃木|エーゲの胡桃|에게해 호두나무|Ägäische Walnuss|Noyer égéen|Nogal del Egeo|Nogueira do Egeu|Noce dell’Egeo|جوز إيجي
pearl|Damascus Pearl|大馬士革珍珠|大马士革珍珠|ダマスカスの真珠|다마스쿠스 진주|Damaskusperle|Perle de Damas|Perla de Damasco|Pérola de Damasco|Perla di Damasco|لؤلؤ دمشق
onyx|Midnight Obsidian|午夜黑曜石|午夜黑曜石|真夜中の黒曜石|밤의 흑요석|Nachtobsidian|Obsidienne de minuit|Obsidiana nocturna|Obsidiana noturna|Ossidiana notturna|سبج منتصف الليل
marble|Alabaster Marble|雪花大理石|雪花大理石|雪花大理石|설화 대리석|Alabastermarmor|Marbre d’albâtre|Mármol de alabastro|Mármore de alabastro|Marmo alabastrino|رخام مرمري
novice|Novice|新手|新手|入門|입문|Anfänger|Débutant|Principiante|Iniciante|Principiante|مبتدئ
club|Club|俱樂部|俱乐部|中級|중급|Verein|Club|Club|Clube|Circolo|لاعب نادٍ
expert|Expert|專家|专家|上級|고급|Experte|Expert|Experto|Especialista|Esperto|خبير
master|Master|大師|大师|名人|마스터|Meister|Maître|Maestro|Mestre|Maestro|أستاذ
gm|Grandmaster|特級大師|特级大师|達人|그랜드마스터|Großmeister|Grand maître|Gran maestro|Grande mestre|Gran maestro|أستاذ كبير
motion|Reduce motion|減少動態|减少动态|動きを減らす|동작 줄이기|Weniger Bewegung|Réduire les animations|Reducir movimiento|Reduzir movimento|Riduci movimento|تقليل الحركة
real|Real dice input|實體骰子手錄|实体骰子手录|実物のダイスを入力|실제 주사위 입력|Eigene Würfel|Dés réels|Dados reales|Dados reais|Dadi reali|إدخال زهر حقيقي
points|Match points|賽點目標|目标分数|目標点|목표 점수|Matchpunkte|Points du match|Puntos|Pontos|Punti|نقاط المباراة
roll|Roll dice|擲骰|掷骰|振る|주사위 굴리기|Würfeln|Lancer|Tirar|Rolar|Lancia|ارمِ الزهر
start|Opening roll|開局擲骰|开局掷骰|開始の出目|첫 주사위|Eröffnungswurf|Premier lancer|Tirada inicial|Rolagem inicial|Primo lancio|رمية البداية
tie|Tie · Roll again|平手，再擲|平手，再掷|同点・再投|동점 · 다시|Gleichstand · Nochmal|Égalité · Relancer|Empate · Repetir|Empate · Repetir|Pari · Ritira|تعادل، أعد الرمي
undo|Undo|復原|撤销|元に戻す|무르기|Zurück|Annuler|Deshacer|Desfazer|Annulla|تراجع
confirm|Confirm|確認|确认|確定|확인|Bestätigen|Confirmer|Confirmar|Confirmar|Conferma|تأكيد
pass|Pass|跳過|跳过|パス|넘기기|Passen|Passer|Pasar|Passar|Passa|تمرير
move|Move a checker|選子移動|选子移动|駒を動かす|말 이동|Stein ziehen|Déplacer un pion|Mover ficha|Mover peça|Muovi una pedina|حرّك حجرًا
ivory|Ivory|象牙|象牙|象牙|백색|Elfenbein|Ivoire|Marfil|Marfim|Avorio|العاج
slate|Obsidian|黑曜石|黑曜石|黒曜石|흑색|Obsidian|Obsidienne|Obsidiana|Obsidiana|Ossidiana|السبج
off|Bear off|收子|出子|上がり|말 빼기|Ausspielen|Sortir|Sacar|Retirar|Porta fuori|إخراج
double|Offer double|提議翻倍|提议翻倍|ダブルを提案|더블 제안|Verdoppeln|Doubler|Doblar|Dobrar|Raddoppia|عرض المضاعفة
cpuTake|Computer accepted the double|電腦接受翻倍|电脑接受翻倍|コンピュータがダブルを受けました|컴퓨터가 더블을 수락했습니다|Computer nimmt an|L’ordinateur accepte le double|La computadora acepta el doble|O computador aceitou o dobro|Il computer accetta il raddoppio|قبل الحاسوب المضاعفة
cpuDrop|Computer declined the double|電腦拒絕翻倍|电脑拒绝翻倍|コンピュータがダブルを断りました|컴퓨터가 더블을 거절했습니다|Computer lehnt ab|L’ordinateur refuse le double|La computadora rechaza el doble|O computador recusou o dobro|Il computer rifiuta il raddoppio|رفض الحاسوب المضاعفة
take|Take|接受|接受|受ける|수락|Annehmen|Accepter|Aceptar|Aceitar|Accetta|قبول
drop|Decline|放棄|放弃|降りる|거절|Ablehnen|Refuser|Rechazar|Recusar|Rifiuta|رفض
proof|Fairness proof|公平驗證|公平验真|公平性の検証|공정성 검증|Würfelnachweis|Preuve d’équité|Prueba de equidad|Prova de justiça|Verifica di equità|إثبات النزاهة
seed|Seed|種子|种子|シード|시드|Startwert|Graine|Semilla|Semente|Seme|البذرة
verified|Verified|驗證一致|验证一致|一致|일치|Geprüft|Vérifié|Verificado|Verificado|Verificato|تم التحقق
failed|Mismatch|驗證不符|验证不符|不一致|불일치|Abweichung|Écart|Diferencia|Divergência|Discordanza|غير متطابق
risk|Hit risk|被打風險|被打风险|ヒットの危険|잡힐 위험|Schlagrisiko|Risque de frappe|Riesgo de captura|Risco de captura|Rischio di colpo|خطر الضرب
chance|Win estimate|估計勝率|估计胜率|推定勝率|예상 승률|Siegchance|Victoire estimée|Victoria estimada|Vitória estimada|Vittoria stimata|فرصة فوز تقديرية
win|Winner|獲勝方|获胜方|勝者|승자|Sieger|Victoire|Victoria|Vitória|Vincitore|الفائز
turns|Turns|回合|回合|手番|턴|Züge|Tours|Turnos|Turnos|Turni|الأدوار
hits|Hits|擊打|吃子|ヒット|잡기|Treffer|Frappes|Capturas|Capturas|Colpi|الضربات
chain|Longest prime|最長連門|最大连门|最長プライム|최장 봉쇄|Längste Kette|Bloc maximal|Bloque máximo|Bloqueio máximo|Blocco massimo|أطول حاجز
errors|Blunders|失誤|失误|悪手|실수|Fehler|Erreurs|Errores|Erros|Errori|الأخطاء
best|Better move|較佳走法|更优走法|改善手|추천 수|Besserer Zug|Meilleur coup|Mejor jugada|Melhor jogada|Mossa migliore|نقلة أفضل
single|Single|單勝|单胜|シングル|단승|Einfach|Simple|Simple|Simples|Semplice|فوز عادي
gammon|Gammon|雙勝|双胜|ギャモン|개먼|Gammon|Gammon|Gammon|Gamão|Gammon|فوز مضاعف
backgammon|Backgammon|三勝|三胜|バックギャモン|백개먼|Backgammon|Backgammon|Backgammon|Gamão triplo|Backgammon|فوز ثلاثي
share|Share|分享|分享|共有|공유|Teilen|Partager|Compartir|Compartilhar|Condividi|مشاركة
home|Home|首頁|首页|ホーム|홈|Startseite|Accueil|Inicio|Início|Home|الرئيسية
next|Continue|繼續|继续|次へ|계속|Weiter|Continuer|Continuar|Continuar|Continua|متابعة
retry|Try again|重試|重试|再挑戦|다시 시도|Erneut versuchen|Réessayer|Reintentar|Tentar de novo|Riprova|حاول مجددًا
solved|Solved|完成|完成|成功|성공|Gelöst|Réussi|Resuelto|Resolvido|Risolto|تم الحل
builders|Opening · Make point|開局造門|开局造门|序盤・拠点作り|오프닝 · 집 만들기|Eröffnung · Punkt bilden|Ouverture · Fermer|Apertura · Cerrar|Abertura · Fechar|Apertura · Chiudi|الافتتاح · أغلق
hit|Hit the blot|擊打單子|击打单子|孤立駒をヒット|외톨이 잡기|Einzelstein schlagen|Frapper le pion isolé|Capturar ficha sola|Capturar peça só|Colpisci la pedina|اضرب الحجر المكشوف
prime|Extend the prime|連門封鎖|连门封锁|連続ブロックを延ばす|연속 봉쇄|Kette erweitern|Prolonger le bloc|Extender bloqueo|Ampliar bloqueio|Estendi il blocco|مدّ الحاجز
anchor|Holding · Make anchor|據守造錨|据守造锚|アンカーを作る|앵커 만들기|Anker bilden|Établir une ancre|Formar ancla|Formar âncora|Crea un’ancora|ثبّت مرساة
race|Bear off both|收完兩子|出完两子|両方上げる|둘 다 빼기|Beide ausspielen|Sortir les deux|Sacar ambas|Retirar as duas|Porta fuori entrambe|أخرج الحجرين
buy|Unlock forever|永久解鎖|永久解锁|永久解除|영구 잠금 해제|Dauerhaft freischalten|Déblocage définitif|Desbloquear para siempre|Desbloquear para sempre|Sblocca per sempre|فتح دائم
restore|Restore purchases|恢復購買|恢复购买|購入を復元|구매 복원|Käufe wiederherstellen|Restaurer les achats|Restaurar compras|Restaurar compras|Ripristina acquisti|استعادة المشتريات
pending|Pending|等待處理|处理中|処理中|처리 중|Ausstehend|En attente|Pendiente|Pendente|In attesa|قيد الانتظار
unavailable|Store unavailable|商店無法連線|商店暂不可用|ストア接続不可|스토어 연결 불가|Store nicht verfügbar|Boutique indisponible|Tienda no disponible|Loja indisponível|Negozio non disponibile|المتجر غير متاح
empty|No purchase found|未找到購買紀錄|未找到购买记录|購入履歴なし|구매 내역 없음|Kein Kauf gefunden|Aucun achat|Sin compras|Nenhuma compra|Nessun acquisto|لم يتم العثور على شراء
close|Close|關閉|关闭|閉じる|닫기|Schließen|Fermer|Cerrar|Fechar|Chiudi|إغلاق
dir|Ivory moves 24 → 1. Pips count the distance left.|象牙從 24 走向 1。點數表示剩餘距離。|象牙从 24 走向 1。点数表示剩余距离。|象牙は24から1へ。ピップは残りの距離。|백색은 24에서 1로 이동합니다. 핍은 남은 거리입니다.|Elfenbein zieht von 24 zu 1. Pips zählen den Restweg.|L’ivoire va de 24 à 1. Les pips mesurent le trajet restant.|Marfil va de 24 a 1. Los pips indican lo que falta.|Marfim vai de 24 a 1. Os pips medem o caminho restante.|Avorio va da 24 a 1. I pip misurano la distanza residua.|يتحرك العاج من ٢٤ إلى ١. النقاط هي المسافة المتبقية.
strike|Hit a lone stone. It must re-enter from the bar first.|擊中單子送上中杠，必須優先進場。|击中单子送上中杠，必须优先进场。|孤立駒をヒット。バーの駒が先に戻ります。|홀로 있는 말을 잡으세요. 중앙의 말부터 다시 들어옵니다.|Einzelsteine schlagen. Von der Bar zuerst einsetzen.|Frappez un pion seul. La barre doit rentrer en premier.|Captura una ficha sola. Primero se vuelve desde la barra.|Capture uma peça só. Volte da barra primeiro.|Colpisci una pedina sola. Rientra prima dalla barra.|اضرب حجرًا منفردًا. يجب إعادة حجر الحاجز أولًا.
gate|Two stones block a point. Build a pair.|兩子成門，對手不能落子。|两子成门，对手不能落子。|2枚でブロックします。|두 말로 자리를 막으세요.|Zwei Steine sperren einen Punkt.|Deux pions bloquent une case.|Dos fichas bloquean una punta.|Duas peças fecham uma casa.|Due pedine bloccano una punta.|حجران يغلقان الخانة. اجمعهما.
read|11/36 means 11 rolls can hit. Cover the blot.|11/36 表示有 11 種骰組能打中。保護單子。|11/36 表示有 11 种骰组能打中。保护单子。|11/36は11通りでヒット可能。孤立駒を守ろう。|11/36은 11가지로 잡힙니다. 말을 보호하세요.|11/36 bedeutet 11 Trefferwürfe. Decke den Stein.|11/36 signifie 11 jets dangereux. Couvrez le pion.|11/36 indica 11 tiradas peligrosas. Cubre la ficha.|11/36 indica 11 jogadas perigosas. Cubra a peça.|11/36 indica 11 tiri pericolosi. Copri la pedina.|١١ من ٣٦ رمية قد تضربك. احمِ الحجر.
finish|All home? Bear off. Oversized dice take the farthest stone.|全進內盤後收子，超點只收最遠子。|全进内盘后出子，超点只出最远子。|全駒が内陣に入ると上がれます。余る目は最遠から。|모두 집에 오면 빼세요. 큰 눈은 가장 먼 말부터.|Alle im Heimfeld? Ausspielen. Zu große Würfe nur für den fernsten Stein.|Tous au jan ? Sortez. Un dé trop fort sort le plus éloigné.|Con todas en casa, retira. Un dado mayor saca la más lejana.|Com todas em casa, retire. Dado maior tira a mais distante.|Tutte a casa? Esci. Un dado più alto ritira la più lontana.|عند تجمّع الأحجار في البيت أخرجها. الرقم الزائد يخرج الأبعد.
both|Higher opening die starts. Use both dice if possible, otherwise the higher. Doubles play four times.|開局大骰先走。能走兩骰必走，否則用可走的大骰。雙點走四次。|开局大骰先走。能走两骰必走，否则用可走的大骰。双点走四次。|初手は大きい目から。両方使い、無理なら大きい目を優先。ゾロ目は4回。|큰 눈이 선공입니다. 두 눈을 다 쓰고 불가능하면 큰 눈 우선. 같은 눈은 네 번.|Höherer Wurf beginnt. Beide Würfel nutzen, sonst den höheren. Pasch zählt vierfach.|Le plus haut commence. Jouez les deux dés, sinon le plus élevé. Double = quatre coups.|Empieza el mayor. Usa ambos dados o el mayor posible. Dobles valen cuatro.|O maior começa. Use ambos ou o maior possível. Duplas valem quatro.|Inizia il più alto. Usa entrambi o il più alto possibile. Doppi per quattro.|يبدأ الأعلى. استخدم الرقمين إن أمكن وإلا فالأعلى الممكن. المزدوج أربع حركات.
score|No stones off costs double. With a stone on the bar or in the winner’s home it costs triple.|一子未收輸雙倍。此時若還在中杠或勝方內盤，輸三倍。|一子未出输双倍。此时若还在中杠或胜方内盘，输三倍。|一枚も上がれずに負けると2倍。さらにバーか勝者の内陣に残ると3倍。|하나도 못 빼면 두 배, 이때 중앙이나 승자의 집에 말이 남으면 세 배입니다.|Kein Stein ausgespielt kostet doppelt. Liegt dabei ein Stein auf der Bar oder im Heimfeld des Siegers, zählt es dreifach.|Sans pion sorti, la défaite vaut double. Avec en plus un pion sur la barre ou dans le jan du vainqueur, elle vaut triple.|Sin sacar fichas se pierde el doble. Si además queda una en la barra o en la casa del ganador, el triple.|Sem tirar peças, perde em dobro. Se ainda há peça na barra ou na casa do vencedor, perde o triplo.|Senza pedine uscite perdi il doppio. Se ne hai anche sulla barra o nella casa di chi vince, perdi il triplo.|إن لم تُخرج أي حجر تخسر الضعف. وإن بقي لك أيضًا حجر على الحاجز أو في بيت الفائز تخسر ثلاثة أضعاف.
reveal|The seed reveals future rolls.|種子可推算後續擲骰。|种子可推算后续掷骰。|シードで次の出目も分かります。|시드로 다음 주사위를 예측할 수 있습니다.|Der Startwert verrät künftige Würfe.|La graine révèle les jets à venir.|La semilla revela las próximas tiradas.|A semente revela as próximas rolagens.|Il seme rivela i tiri futuri.|تكشف البذرة الرميات القادمة.
cube|Double before rolling. Decline loses the current stake. No cube in the first game at match point.|擲骰前提議翻倍。拒絕輸原分。首次賽點局停用翻倍。|掷骰前提议翻倍。拒绝输原分。首次赛点局停用翻倍。|振る前にダブル。拒否は元の点で負け。初のマッチポイント局は不可。|굴리기 전 더블. 거절하면 현재 배점으로 패배. 첫 매치 포인트 판은 제외.|Vor dem Wurf verdoppeln. Ablehnen verliert den Einsatz. Beim ersten Matchball kein Würfel.|Doublez avant le jet. Refuser coûte la mise. Pas de videau au premier point de match.|Dobla antes de tirar. Rechazar pierde el valor actual. Sin cubo en el primer punto de partido.|Dobre antes de rolar. Recusar perde o valor atual. Sem cubo no primeiro match point.|Raddoppia prima del tiro. Rifiutare costa la posta. Niente cubo al primo match point.|ضاعف قبل الرمي. الرفض يخسر القيمة الحالية. لا مضاعفة في أول جولة على نقطة الحسم.
`.trim().split('\n').map(row=>row.split('|'))
 const dict=Object.fromEntries(rows.map(([key,...values])=>[key,values]))
 const detect=tag=>/^zh/i.test(tag)?(/Hant|HK|TW|MO/i.test(tag)?codes[1]:codes[2]):codes.find(x=>x.slice(0,2)===tag.slice(0,2))||'en'
 return {codes,names,dict,detect}
})()
