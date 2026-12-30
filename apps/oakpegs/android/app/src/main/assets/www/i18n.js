globalThis.Locale=(()=>{
  const languages={'en':'English','zh-Hant':'繁體中文','zh-Hans':'简体中文',ja:'日本語',ko:'한국어',de:'Deutsch',fr:'Français',es:'Español','pt-BR':'Português (Brasil)',it:'Italiano'}
  const rows=`
classic|Play Classic|經典對局|经典对局|クラシック|클래식 시작|Klassisch spielen|Partie classique|Partida clásica|Jogo clássico|Gioca classico
resume|Resume|繼續對局|继续对局|再開|이어하기|Fortsetzen|Reprendre|Continuar|Continuar|Riprendi
levels|Last 6 holes|最後 6 孔|最后 6 孔|残り6穴|마지막 6칸|Letzte 6 Löcher|6 derniers trous|Últimos 6|Últimas 6 casas|Ultimi 6 fori
daily|Daily|每日挑戰|每日挑战|毎日挑戦|오늘의 도전|Tagesrätsel|Défi du jour|Reto diario|Desafio diário|Sfida di oggi
settings|Settings|設定|设置|設定|설정|Einstellungen|Réglages|Ajustes|Ajustes|Impostazioni
language|Language|語言|语言|言語|언어|Sprache|Langue|Idioma|Idioma|Lingua
privacy|Privacy Policy|隱私權政策|隐私政策|プライバシーポリシー|개인정보 처리방침|Datenschutz|Confidentialité|Privacidad|Privacidade|Privacy
night|Midnight Hearth|深夜爐火|午夜壁炉|真夜中の暖炉|심야 모드|Nachtmodus|Mode nuit|Modo noche|Modo noturno|Modalità notte
large|Large, high-contrast cards|大字高對比牌面|大字高对比牌面|大きく鮮明な札|큰 글자와 고대비|Große Kontrastkarten|Grandes cartes contrastées|Cartas grandes de alto contraste|Cartas grandes de alto contraste|Carte grandi ad alto contrasto
music|Music|音樂|音乐|音楽|음악|Musik|Musique|Música|Música|Musica
sound|Sound Effects|音效|音效|効果音|효과음|Effekte|Effets|Efectos|Efeitos|Effetti
auto|Auto peg|自動插釘|自动插钉|自動でピンを移動|자동 핀 이동|Automatisch stecken|Pions automatiques|Clavijas automáticas|Pinos automáticos|Pioli automatici
manual|Count by hand|手動計分|手动数分|手動で集計|직접 계산|Selbst zählen|Compter à la main|Contar a mano|Contar à mão|Conta a mano
hint|Highlight missed points|標出漏分|标出漏分|見落としを表示|놓친 점수 표시|Fehlpunkte zeigen|Signaler les oublis|Resaltar omisiones|Mostrar pontos perdidos|Mostra punti persi
motion|Reduce motion & flashes|減少動態與閃光|减少动态与闪光|動きと光を抑える|동작과 섬광 줄이기|Weniger Bewegung und Licht|Limiter animations et éclats|Reducir movimiento y destellos|Reduzir animações e brilho|Riduci movimento e lampi
vibrate|Haptics|觸覺回饋|振动反馈|振動|진동|Vibration|Vibrations|Vibración|Vibração|Vibrazione
wood|Board|木板|木板|ボード|보드|Brett|Plateau|Tablero|Tabuleiro|Tavola
woods|Oak,Walnut,Maple,Cherry,Smoked oak|橡木,胡桃,楓木,櫻桃木,燻橡木|橡木,胡桃,枫木,樱桃木,熏橡木|オーク,クルミ,カエデ,サクラ,燻製オーク|참나무,호두나무,단풍나무,벚나무,훈연 참나무|Eiche,Nussbaum,Ahorn,Kirsche,Räuchereiche|Chêne,Noyer,Érable,Merisier,Chêne fumé|Roble,Nogal,Arce,Cerezo,Roble ahumado|Carvalho,Nogueira,Bordo,Cerejeira,Carvalho defumado|Quercia,Noce,Acero,Ciliegio,Rovere affumicato
difficulty|Opponent|對手|对手|対戦相手|상대|Gegner|Adversaire|Rival|Oponente|Avversario
tiers|Fireside,Club,Captain,Grandmaster|爐邊,俱樂部,船長,宗師|炉边,俱乐部,船长,宗师|入門,クラブ,船長,名人|입문,클럽,선장,그랜드마스터|Kaminrunde,Klub,Kapitän,Großmeister|Détente,Club,Capitaine,Grand maître|Casual,Club,Capitán,Gran maestro|Casual,Clube,Capitão,Grão-mestre|Relax,Club,Capitano,Gran maestro
rules|Quick rules|規則速查|规则速查|ルール早見表|규칙 요약|Kurzregeln|Règles express|Reglas rápidas|Regras rápidas|Regole rapide
learn|Interactive tutorial|互動教學|互动教学|体験レッスン|체험 학습|Spielanleitung starten|Tutoriel interactif|Tutorial interactivo|Tutorial interativo|Tutorial interattivo
skip|Skip|跳過|跳过|スキップ|건너뛰기|Überspringen|Passer|Saltar|Pular|Salta
you|You|你|你|自分|나|Du|Vous|Tú|Você|Tu
crib|Crib|底牌|底牌|クリブ|크리브|Krippe|Réserve|Cuna|Berço|Pozzetto
discard|Discard two|棄兩張牌|弃两张牌|2枚捨てる|2장 버리기|Zwei ablegen|Écarter deux cartes|Descartar dos|Descartar duas|Scarta due
cut|Cut|切牌|切牌|カット|카드 자르기|Abheben|Couper|Cortar|Cortar|Taglia
play|Play card|出牌|出牌|札を出す|카드 내기|Karte spielen|Jouer|Jugar carta|Jogar carta|Gioca carta
peg|Move the gold peg|移動金釘|移动金钉|金のピンを動かす|금색 핀 이동|Goldstift versetzen|Avancer le pion doré|Mover clavija dorada|Mover pino dourado|Muovi il piolo d’oro
next|Continue|繼續|继续|次へ|계속|Weiter|Continuer|Seguir|Avançar|Avanti
count|Count exactly|精準計分|精准数分|正確に数える|정확히 계산|Genau zählen|Compte exact|Cuenta exacta|Contagem exata|Conteggio esatto
confirm|Confirm|確認|确认|決定|확인|Bestätigen|Valider|Confirmar|Confirmar|Conferma
miss|Check the groups|查看漏算組合|查看漏算组合|組を確認|조합 확인|Gruppen prüfen|Vérifier les groupes|Revisa los grupos|Confira os grupos|Controlla i gruppi
keep|Discard two for the highest hand|棄兩張使手牌最高分|弃两张使手牌最高分|2枚捨てて最高点に|2장을 버려 최고점 만들기|Zwei ablegen für das beste Blatt|Écartez deux cartes pour le maximum|Descarta dos para el máximo|Descarte duas para a maior mão|Scarta due per la mano migliore
strike|Win in one play|一張絕殺|一张绝杀|一手で勝利|한 수로 승리|In einem Zug gewinnen|Gagner en un coup|Gana en una jugada|Vença em uma jogada|Vinci in una mossa
retry|Try again|再試一次|再试一次|もう一度|다시 시도|Erneut versuchen|Réessayer|Reintentar|Tentar de novo|Riprova
fifteen|Fifteen|十五|十五|十五|십오|Fünfzehn|Quinze|Quince|Quinze|Quindici
thirty|Thirty-one|三十一|三十一|三十一|삼십일|Einunddreißig|Trente et un|Treinta y uno|Trinta e um|Trentuno
pair|Pair|對子|对子|ペア|페어|Paar|Paire|Pareja|Par|Coppia
run|Run|順子|顺子|連番|연속|Folge|Suite|Escalera|Sequência|Scala
flush|Flush|同花|同花|同じスート|플러시|Eine Farbe|Couleur|Color|Mesmo naipe|Colore
nobs|His Nobs|同花傑克|同花杰克|同じ組のJ|같은 무늬 J|Passender Bube|Valet assorti|Jota del palo|Valete do naipe|Fante del seme
heels|His Heels|切出傑克|切出杰克|カットでJ|J 컷|Bube aufgedeckt|Valet à la coupe|Jota al corte|Valete no corte|Fante al taglio
go|Go|過牌|过牌|パス|패스|Passe|Passe|Paso|Passo|Passo
last|Last card|尾牌|尾牌|最後の札|마지막 카드|Letzte Karte|Dernière carte|Última carta|Última carta|Ultima carta
won|Victory|勝利|胜利|勝利|승리|Sieg|Victoire|Victoria|Vitória|Vittoria
lost|Defeat|惜敗|惜败|敗北|패배|Niederlage|Défaite|Derrota|Derrota|Sconfitta
normal|Classic|經典|经典|通常|일반|Klassisch|Classique|Clásica|Clássico|Classica
skunk|Skunk|大勝|大胜|大差|스컹크|Skunk|Victoire large|Victoria amplia|Vitória ampla|Vittoria netta
double|Double skunk|雙倍大勝|双倍大胜|圧勝|더블 스컹크|Doppelter Skunk|Victoire écrasante|Victoria aplastante|Vitória esmagadora|Vittoria schiacciante
again|Play again|再玩一局|再玩一局|もう一局|한 판 더|Noch einmal|Rejouer|Otra partida|Jogar de novo|Rigioca
share|Share|分享|分享|シェア|공유|Teilen|Partager|Compartir|Compartilhar|Condividi
coach|Discard coach|棄牌教練|弃牌教练|捨て札の復習|버린 카드 분석|Ablagehilfe|Conseils de défausse|Consejos de descarte|Análise do descarte|Analisi degli scarti
subtitle|Classic Cribbage|經典克里比奇|经典克里比奇|クラシック・クリベッジ|클래식 크리비지|Klassisches Cribbage|Cribbage classique|Cribbage clásico|Cribbage clássico|Cribbage classico
localPrice|Price at checkout|結帳時顯示價格|结账时显示价格|購入画面で価格を確認|결제 시 가격 표시|Preis beim Kauf|Prix à la caisse|Precio al pagar|Preço no pagamento|Prezzo alla cassa
chapters|Quick fifteens,Missed points,Run tactics,Crib decisions,Final peg|十五點速算,漏分陷阱,順子攻防,底牌取捨,最後一釘|十五点速算,漏分陷阱,顺子攻防,底牌取舍,最后一钉|15の速算,見落とし注意,連番の攻防,クリブの選択,最後の一手|15점 속산,놓치기 쉬운 점수,연속 수 전략,크리브 선택,마지막 핀|Schnelle Fünfzehn,Übersehene Punkte,Folgen,Die Krippe,Letzter Stift|Quinze express,Points oubliés,Suites,Choix de réserve,Dernier pion|Quinces rápidos,Puntos perdidos,Escaleras,La cuna,Última clavija|Quinzes rápidos,Pontos perdidos,Sequências,O berço,Último pino|Quindici veloci,Punti persi,Scale,Il pozzetto,Ultimo piolo
legend|♦ Discard / ♠ Win in one / ♣ Exact count|♦ 棄牌 / ♠ 出牌絕殺 / ♣ 精準計分|♦ 弃牌 / ♠ 打牌绝杀 / ♣ 精准数分|♦ 捨て札 / ♠ 一手で勝利 / ♣ 正確な計算|♦ 버리기 / ♠ 한 수로 승리 / ♣ 정확한 계산|♦ Ablegen / ♠ Siegzug / ♣ Genau zählen|♦ Écart / ♠ Coup gagnant / ♣ Compte exact|♦ Descarte / ♠ Remate / ♣ Cuenta exacta|♦ Descarte / ♠ Vitória / ♣ Conta exata|♦ Scarto / ♠ Vittoria / ♣ Conto esatto
hands|Hands played|本局手數|本局手数|プレイ数|플레이 횟수|Gespielte Hände|Mains jouées|Manos jugadas|Mãos jogadas|Mani giocate
best|Best hand|最高單手|最高单手|最高の手札|최고 손패|Bestes Blatt|Meilleure main|Mejor mano|Melhor mão|Mano migliore
pegging|Pegging points|插釘總分|插钉总分|ペギング得点|페깅 점수|Steckpunkte|Points de jeu|Puntos de juego|Pontos de jogo|Punti di gioco
seed|Deal seed|發牌局號|发牌局号|配札シード|딜 시드|Spielnummer|Nº de donne|N.º de reparto|Nº da rodada|N. distribuzione
ev|Net EV · hand ± crib · your discard → best|淨期望 · 手牌 ± 底牌 · 你的棄牌 → 最佳|净期望 · 手牌 ± 底牌 · 你的弃牌 → 最佳|期待値 · 手札 ± クリブ · 自分 → 最善|순기댓값 · 손패 ± 크리브 · 내 선택 → 최선|Erwartung · Blatt ± Krippe · Du → Bestwert|Espérance · main ± réserve · vous → optimum|Valor esperado · mano ± cuna · tú → mejor|Valor esperado · mão ± berço · você → melhor|Valore atteso · mano ± pozzetto · tu → migliore
buy|Unlock forever|永久解鎖|永久解锁|永久解除|영구 잠금 해제|Dauerhaft freischalten|Débloquer à vie|Desbloquear para siempre|Desbloquear para sempre|Sblocca per sempre
restore|Restore purchases|恢復購買|恢复购买|購入を復元|구매 복원|Käufe wiederherstellen|Restaurer les achats|Restaurar compras|Restaurar compras|Ripristina acquisti
free|Free forever · unlimited classic games, 12 puzzles and the daily challenge.|永久免費 · 無限經典局、12 關和每日挑戰。|永久免费 · 无限经典局、12 关和每日挑战。|ずっと無料 · 無制限の対局、12問と毎日の挑戦。|평생 무료 · 무제한 클래식과 12문제, 일일 도전.|Dauerhaft gratis · unbegrenzte Partien, 12 Rätsel und das Tagesrätsel.|Gratuit à vie · parties illimitées, 12 énigmes et défi du jour.|Gratis siempre · partidas ilimitadas, 12 retos y desafío diario.|Sempre grátis · partidas ilimitadas, 12 desafios e o desafio diário.|Sempre gratis · partite illimitate, 12 enigmi e sfida del giorno.
offer|One purchase · all 60 puzzles, Grandmaster, discard coach and four extra boards. No ads or subscriptions.|一次買斷 · 全 60 關、宗師、棄牌教練和四款額外木板。無廣告，無訂閱。|一次买断 · 全 60 关、宗师、弃牌教练和四款额外木板。无广告，无订阅。|買い切り · 全60問、名人、捨て札の復習、追加ボード4種。広告・定期購入なし。|한 번 구매로 60문제, 그랜드마스터, 버린 카드 분석과 추가 보드 4종. 광고와 구독 없음.|Einmal kaufen · alle 60 Rätsel, Großmeister, Ablagehilfe und vier weitere Bretter. Keine Werbung, kein Abo.|Achat unique · 60 énigmes, grand maître, conseils et quatre plateaux de plus. Sans publicité ni abonnement.|Pago único · 60 retos, gran maestro, consejos de descarte y cuatro tableros más. Sin anuncios ni suscripciones.|Compra única · 60 desafios, grão-mestre, análise e mais quatro tabuleiros. Sem anúncios nem assinaturas.|Acquisto unico · 60 enigmi, gran maestro, analisi e altre quattro tavole. Senza pubblicità né abbonamenti.
offline|Store unavailable. Tap to retry.|商店無法連線，點按重試。|商店暂不可用，点击重试。|ストアに接続できません。タップで再試行。|스토어 연결 실패. 눌러서 재시도하세요.|Shop nicht erreichbar. Zum Wiederholen tippen.|Boutique indisponible. Touchez pour réessayer.|Tienda no disponible. Toca para reintentar.|Loja indisponível. Toque para tentar de novo.|Negozio non disponibile. Tocca per riprovare.
empty|No purchase found|找不到購買紀錄|未找到购买记录|購入履歴なし|구매 내역 없음|Kein Kauf gefunden|Aucun achat trouvé|No hay compras|Nenhuma compra|Nessun acquisto
owned|Unlocked|已解鎖|已解锁|解除済み|잠금 해제됨|Freigeschaltet|Débloqué|Desbloqueado|Desbloqueado|Sbloccato
pending|Pending|處理中|处理中|保留中|처리 중|Ausstehend|En attente|Pendiente|Pendente|In attesa
home|Home|首頁|首页|ホーム|홈|Startseite|Accueil|Inicio|Início|Home
close|Close|關閉|关闭|閉じる|닫기|Schließen|Fermer|Cerrar|Fechar|Chiudi
t0|First to 121 wins. Tap both kings to send them to the dealer’s crib.|先到 121 獲勝。點兩張 K 放入莊家底牌。|先到 121 获胜。点两张 K 放入庄家底牌。|先に121点で勝ち。Kを2枚選び親のクリブへ。|121점이 목표입니다. K 두 장을 눌러 딜러의 크리브로 보내세요.|Wer zuerst 121 hat, gewinnt. Beide Könige in die Krippe legen.|Atteignez 121 en premier. Touchez les deux rois pour la réserve du donneur.|Gana quien llegue a 121. Toca ambos reyes para la cuna del repartidor.|Chegue a 121 primeiro. Toque nos dois reis para o berço de quem dá.|Vince chi arriva a 121. Tocca i due re per il pozzetto del mazziere.
t1|Cut the shared card. A jack gives the dealer two points.|切出公共牌。若為 J，莊家得兩分。|切出公共牌。若为 J，庄家得两分。|共通札をめくろう。Jなら親に2点。|공용 카드를 여세요. J면 딜러가 2점 획득합니다.|Gemeinsame Karte aufdecken. Ein Bube bringt dem Geber zwei Punkte.|Coupez la carte commune. Un valet vaut deux points au donneur.|Corta la carta común. Una jota da dos puntos al repartidor.|Corte a carta comum. Um valete dá dois pontos a quem dá.|Taglia la carta comune. Un fante dà due punti al mazziere.
t2|Play a five on the ten. Reaching 15 earns two. Never go over 31.|在 10 後出 5。湊 15 得兩分，不可超過 31。|在 10 后出 5。凑 15 得两分，不可超过 31。|10に5を出そう。15で2点。31を超えないように。|10에 5를 내세요. 15면 2점, 31을 넘기면 안 돼요.|Eine Fünf zur Zehn spielen. 15 bringt zwei Punkte. Nie über 31 gehen.|Jouez un cinq sur le dix. 15 vaut deux points. Ne dépassez pas 31.|Juega un cinco sobre el diez. Sumar 15 da dos puntos. No pases de 31.|Jogue um cinco sobre o dez. Somar 15 vale dois pontos. Não passe de 31.|Gioca un cinque sul dieci. Con 15 fai due punti. Non superare 31.
t3|Drag the rear gold peg past the front one, or tap the bright hole.|把後金釘拖過前釘，或點亮孔。|把后金钉拖过前钉，或点亮孔。|後ろの金ピンを前へ移すか、光る穴をタップ。|뒤 금색 핀을 앞 핀 너머로 끌거나 빛나는 구멍을 누르세요.|Hinteren Goldstift nach vorn ziehen oder leuchtendes Loch antippen.|Faites passer le pion arrière devant ou touchez le trou lumineux.|Arrastra la clavija trasera hacia delante o toca el agujero iluminado.|Arraste o pino traseiro para a frente ou toque no furo iluminado.|Trascina il piolo posteriore oltre l’altro o tocca il foro luminoso.
t4|The perfect hand! Eight fifteens, six pairs and a matching jack. Enter 29.|完美手牌！八組十五、六對及同花 J。輸入 29。|完美手牌！八组十五、六对及同花 J。输入 29。|最高の手！15が8組、ペア6組と同じ組のJ。29を入力。|최고의 패! 15가 8개, 페어 6개와 같은 무늬 J. 29를 입력하세요.|Perfekt! Achtmal 15, sechs Paare und passender Bube. Gib 29 ein.|Main parfaite ! Huit quinze, six paires et valet assorti. Entrez 29.|¡Mano perfecta! Ocho quinces, seis parejas y jota del palo. Marca 29.|Mão perfeita! Oito quinzes, seis pares e valete do naipe. Marque 29.|Mano perfetta! Otto quindici, sei coppie e fante del seme. Inserisci 29.
r0|First to 121 wins immediately. Each player discards two of six into the dealer’s crib. Cut a jack and the dealer scores 2.|先到 121 即勝。各從六張棄兩張入莊家底牌。切 J 莊家得 2。|先到 121 即胜。各从六张弃两张入庄家底牌。切 J 庄家得 2。|先に121点で勝利。各自6枚から2枚を親のクリブへ。切り札がJなら親に2点。|먼저 121점이면 승리. 각자 6장 중 2장을 딜러의 크리브에 둡니다. 공용 카드가 J면 딜러 2점.|121 gewinnt sofort. Je zwei von sechs Karten in die Krippe des Gebers legen. Aufgedeckter Bube gibt dem Geber 2.|121 gagne aussitôt. Chacun écarte deux cartes sur six pour la réserve du donneur. Un valet à la coupe lui donne 2.|121 gana al instante. Cada uno pone dos de seis en la cuna del repartidor. Si corta una jota, este suma 2.|121 vence na hora. Cada um põe duas de seis no berço de quem dá. Valete no corte vale 2 para quem dá.|A 121 si vince subito. Due carte su sei a testa nel pozzetto. Fante al taglio, 2 al mazziere.
r1|Non-dealer leads. A = 1, faces = 10. Stop at 31. Score 2 for 15 or 31. Equal ranks in a row score 2/6/12. A run of 3+ in any order scores its length. If neither can play, last card scores 1 unless at 31. Reset.|非莊先出。A 算 1，人頭牌 10。上限 31，湊 15 或 31 得 2。連續同點得 2/6/12。三張起亂序順子按長度得分。雙方無法出牌時尾牌得 1（31 除外），歸零。|非庄先出。A 算 1，人头牌 10。上限 31，凑 15 或 31 得 2。连续同点得 2/6/12。三张起乱序顺子按长度得分。双方无法出牌时尾牌得 1（31 除外），归零。|子が先。Aは1、絵札は10。上限31。15か31で2点。同値連続は2/6/12。順不同の3連番以上は枚数分。双方出せなければ最後に1点（31を除く）、0に戻す。|비딜러 선공. A는 1, 그림은 10. 최대 31. 15와 31은 2점. 같은 수 연속은 2/6/12점. 순서 무관 연속 3장 이상은 장수만큼. 둘 다 못 내면 마지막 1점(31 제외) 후 초기화.|Nichtgeber beginnt. Ass 1, Bilder 10. Maximal 31. Für 15 oder 31 gibt es 2. Gleiche nacheinander geben 2/6/12. Folgen ab 3 in beliebiger Reihenfolge zählen ihre Länge. Können beide nicht, letzte Karte 1 außer bei 31. Neustart.|Le non-donneur commence. As 1, figures 10. Maximum 31. 15 ou 31 vaut 2. Même rang de suite, 2/6/12. Suite de 3 ou plus même en désordre, un point par carte. Si les deux passent, dernière carte 1 sauf à 31. Retour à zéro.|Empieza quien no reparte. As 1, figuras 10. Máximo 31. 15 o 31 da 2. Iguales seguidas dan 2/6/12. Escalera de 3 o más en cualquier orden, un punto por carta. Si ambos pasan, última carta 1 salvo en 31. Vuelve a cero.|Começa quem não dá. Ás 1, figuras 10. Limite 31. 15 ou 31 vale 2. Iguais seguidas valem 2/6/12. Sequência de 3 ou mais em qualquer ordem vale seu tamanho. Se ambos passam, última carta 1 salvo em 31. Volta a zero.|Inizia chi non dà. Asso 1, figure 10. Limite 31. 15 o 31 vale 2. Uguali di fila 2/6/12. Scale da 3 in qualsiasi ordine valgono la lunghezza. Se passano entrambi, ultima carta 1 salvo a 31. Si azzera.
r2|Count with the cut in order of non-dealer, dealer, crib. Each 15 and pair scores 2. Count every longest run. Same suit scores 4 or 5 (crib needs 5). Jack matching the cut suit scores 1.|加切牌依序計非莊、莊家、底牌。每組十五和對子得 2。計所有最長順子。同花得 4 或 5（底牌須 5）。與切牌同花的 J 得 1。|加切牌依序计非庄、庄家、底牌。每组十五和对子得 2。计所有最长顺子。同花得 4 或 5（底牌须 5）。与切牌同花的 J 得 1。|共通札を加え子、親、クリブの順。各15とペアは2点。最長連番をすべて数える。同じ組は4か5点（クリブは5枚必須）。共通札と同じ組のJは1点。|공용 카드를 더해 비딜러, 딜러, 크리브 순으로 계산. 15와 페어마다 2점. 최장 연속은 모두 계산. 같은 무늬 4점 또는 5점(크리브는 5장 필수). 공용 카드와 같은 무늬 J는 1점.|Mit Startkarte zählen, erst Nichtgeber, dann Geber, dann Krippe. Je 15 und Paar 2. Alle längsten Folgen zählen. Gleiche Farbe 4 oder 5 (Krippe nur 5). Bube in Startfarbe 1.|Avec la coupe, comptez le non-donneur, le donneur puis la réserve. Chaque 15 et paire vaut 2. Toutes les suites maximales comptent. Couleur 4 ou 5 (réserve 5 uniquement). Valet assorti à la coupe 1.|Con el corte cuenta primero quien no reparte, luego el repartidor y la cuna. Cada 15 y pareja da 2. Todas las escaleras máximas cuentan. Color 4 o 5 (cuna solo 5). Jota del palo del corte 1.|Com o corte conte quem não dá, quem dá e o berço. Cada 15 e par vale 2. Conte todas as sequências máximas. Mesmo naipe 4 ou 5 (berço só 5). Valete do naipe do corte 1.|Con il taglio conta prima chi non dà, poi mazziere e pozzetto. Ogni 15 e coppia vale 2. Conta tutte le scale massime. Colore 4 o 5 (pozzetto solo 5). Fante del seme del taglio 1.
`.trim().split('\n').map(row=>row.split('|'))
  const table={}
  for(const [key,...texts] of rows){
    if(table[key]||texts.length!==10||texts.some(x=>!x.trim()))throw Error(key)
    table[key]=texts
  }
  return {languages,table,get:(key,lang)=>table[key][Object.keys(languages).indexOf(lang)]}
})()
