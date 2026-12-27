export const languages={en:'English','zh-Hans':'简体中文','zh-Hant':'繁體中文',ja:'日本語',ko:'한국어',de:'Deutsch',fr:'Français',es:'Español','pt-BR':'Português (Brasil)',it:'Italiano'}
export const messages=Object.fromEntries(Object.keys(languages).map(lang=>[lang,{}]))
export const partIds=[]
function rows(text){
  for(const line of text.trim().split('\n')){
    const [id,...cells]=line.split('|')
    if(cells.length!==10||id in messages.en)throw Error('Bad translation row '+id)
    Object.keys(languages).forEach((lang,i)=>{messages[lang][id]=cells[i]})
    if(id.endsWith('Info'))partIds.push(id.slice(0,-4))
  }
}
rows(`
cassette|Cassette Player|卡带机|卡帶機|カセットプレーヤー|카세트 플레이어|Kassettenspieler|Baladeur cassette|Casetera|Toca-fitas|Lettore cassette
torch|Brass Flashlight|黄铜手电筒|黃銅手電筒|真鍮の懐中電灯|황동 손전등|Messinglampe|Lampe en laiton|Linterna de latón|Lanterna de latão|Torcia in ottone
clock|Alarm Clock|机械闹钟|機械鬧鐘|機械式目覚まし|기계식 시계|Mechanischer Wecker|Réveil mécanique|Despertador|Despertador|Sveglia meccanica
camera|35mm Camera|35mm 胶片相机|35mm 底片相機|35mm カメラ|35mm 카메라|35-mm-Kamera|Appareil 35 mm|Cámara de 35 mm|Câmera 35 mm|Fotocamera 35 mm
radio|Transistor Radio|晶体管收音机|電晶體收音機|ラジオ|트랜지스터 라디오|Transistorradio|Radio à transistors|Radio portátil|Rádio portátil|Radio portatile
fan|Mini Desk Fan|迷你台扇|迷你桌扇|卓上扇風機|탁상 선풍기|Tischventilator|Ventilateur|Ventilador|Miniventilador|Ventilatore
shelf|Workshop shelf|工坊陈列架|工坊陳列架|工房の棚|공방 진열대|Werkstattregal|Étagère de l’atelier|Estante del taller|Estante da oficina|Scaffale
devices|Devices|台设备|台裝置|台|기기|Geräte|Appareils|Aparatos|Aparelhos|Dispositivi
free|Free · 3 jobs|免费 · 3 份委托|免費 · 3 份委託|無料 · 3 件|무료 · 3건|Gratis · 3 Aufträge|Gratuit · 3 missions|Gratis · 3 encargos|Grátis · 3 serviços|Gratis · 3 lavori
bench|On the bench|维修台|維修台|作業台|작업대|Werkbank|À l’établi|En el banco|Na bancada|Sul banco
next|Next Workbench Ticket|下一份维修委托|下一份維修委託|次の修理依頼|다음 수리 의뢰|Nächster Auftrag|Prochaine mission|Siguiente encargo|Próximo serviço|Prossimo incarico
job|Job|委托|委託|依頼|의뢰|Auftrag|Mission|Encargo|Serviço|Lavoro
diagnostic|Test|测电|測試|診断|진단|Prüfen|Test|Prueba|Teste|Test
teardown|Open|拆卸|拆卸|分解|분해|Öffnen|Ouvrir|Abrir|Abrir|Apri
repair|Repair|维修|維修|修理|수리|Reparatur|Réparer|Reparar|Reparar|Ripara
reassemble|Refit|装回|裝回|組立|조립|Montage|Remonter|Montar|Montar|Rimonta
hint|Hint|提示|提示|ヒント|도움말|Tipp|Indice|Pista|Dica|Aiuto
inspect|Component inspector|零件百科|零件百科|部品図鑑|부품 도감|Bauteillexikon|Guide des pièces|Guía de piezas|Guia de peças|Guida ai pezzi
screwdriver|Screwdriver|螺丝刀|螺絲起子|ドライバー|드라이버|Schraubendreher|Tournevis|Destornillador|Chave|Cacciavite
tweezers|Tweezers|镊子|鑷子|ピンセット|핀셋|Pinzette|Pince|Pinzas|Pinça|Pinzette
brush|Brush|清洁刷|清潔刷|ブラシ|솔|Pinsel|Brosse|Cepillo|Pincel|Spazzola
solder|Solder|电烙铁|烙鐵|はんだごて|인두|Lötkolben|Fer à souder|Soldador|Solda|Saldatore
parts|Parts|新零件|新零件|交換部品|부품|Ersatzteile|Pièces|Piezas|Peças|Ricambi
test|Press the power switch|按下电源键|按下電源鍵|電源を押そう|전원 버튼을 누르세요|Schalter drücken|Appuyez sur le bouton|Pulsa el interruptor|Pressione o botão|Premi il pulsante
remove|Remove four screws|逐枚拆下四颗螺丝|逐一卸下四顆螺絲|ねじを4本外す|나사 4개 풀기|Vier Schrauben lösen|Retirez les quatre vis|Retira los cuatro tornillos|Remova os quatro parafusos|Svita le quattro viti
lift|Lift backplate|掀开后盖|掀開背蓋|カバーを外す|덮개 열기|Deckel abheben|Retirer le capot|Quitar la tapa|Retirar a tampa|Solleva il coperchio
close|Refit backplate|装回后盖|裝回背蓋|カバーを戻す|덮개 닫기|Deckel aufsetzen|Remettre le capot|Colocar la tapa|Colocar a tampa|Rimetti il coperchio
tighten|Tighten four screws|拧紧四颗螺丝|鎖緊四顆螺絲|ねじを4本締める|나사 4개 조이기|Vier Schrauben anziehen|Serrez les quatre vis|Aprieta los cuatro tornillos|Aperte os quatro parafusos|Stringi le quattro viti
on|POWER ON|通电|開機|電源オン|전원 켜기|Einschalten|Allumer|Encender|Ligar|Accendi
look|Tap a component to learn more|点击任意零件查看作用|點選任意零件查看用途|部品をタップして調べる|부품을 눌러 알아보세요|Tippe auf ein Bauteil|Touchez une pièce|Toca una pieza|Toque em uma peça|Tocca un pezzo
wrong|Try another tool|换一件工具试试|試試其他工具|別の工具を選ぼう|다른 공구를 써 보세요|Anderes Werkzeug wählen|Changez d’outil|Prueba otra herramienta|Troque de ferramenta|Cambia utensile
snapped|Snapped|断裂|斷裂|破断|파손|Gerissen|Cassé|Roto|Rompido|Rotto
oxide|Oxidized|氧化|氧化|酸化|산화|Oxidiert|Oxydé|Oxidado|Oxidado|Ossidato
cracked|Cracked|开裂|裂開|亀裂|균열|Riss|Fissure|Grieta|Trinca|Crepa
dust|Dust|积尘|積塵|ほこり|먼지|Staub|Poussière|Polvo|Poeira|Polvere
stuck|Jammed|卡死|卡住|固着|걸림|Blockiert|Bloqué|Atascado|Travado|Bloccato
loose|Loose|松脱|鬆脫|緩み|느슨함|Locker|Détaché|Suelto|Solto|Allentato
dead|Empty|耗尽|耗盡|電池切れ|방전|Leer|À plat|Agotada|Esgotada|Scarica
blown|Blown|熔断|熔斷|溶断|단선|Defekt|Grillé|Fundido|Queimado|Bruciato
offset|Misaligned|错位|錯位|ずれ|어긋남|Versetzt|Décalé|Desviado|Desalinhado|Fuori asse
missing|Removed|已取出|已取出|取り外し済み|제거됨|Entfernt|Retiré|Retirado|Removido|Rimosso
fixed|Faults Fixed|已修复故障|排除故障|修理箇所|수리 완료|Fehler behoben|Pannes réparées|Averías resueltas|Falhas corrigidas|Guasti risolti
learned|Parts Learned|认识零件|認識零件|調べた部品|확인한 부품|Teile gelernt|Pièces étudiées|Piezas vistas|Peças vistas|Pezzi studiati
alive|Back to life!|重新运转！|重獲新生！|復活！|다시 작동해요!|Läuft wieder!|Ça remarche !|¡Funciona!|Voltou à vida!|Funziona!
cert|Repair Certificate|维修证书|維修證書|修理証明書|수리 인증서|Reparaturzertifikat|Certificat de réparation|Certificado de reparación|Certificado de reparo|Certificato di riparazione
share|Share Repair Certificate|分享维修证书|分享維修證書|証明書を共有|인증서 공유|Zertifikat teilen|Partager le certificat|Compartir certificado|Compartilhar certificado|Condividi certificato
replay|Re-Disassemble|重新拆解|重新拆解|もう一度分解|다시 분해|Erneut zerlegen|Redémonter|Desmontar de nuevo|Desmontar de novo|Smonta di nuovo
nextJob|Next Job|下一单|下一單|次の依頼|다음 의뢰|Weiter|Mission suivante|Otro encargo|Próximo serviço|Prossimo lavoro
hide|Hide Name|隐藏昵称|隱藏暱稱|名前を隠す|이름 숨기기|Name ausblenden|Masquer le nom|Ocultar nombre|Ocultar nome|Nascondi nome
name|Nickname|昵称|暱稱|ニックネーム|닉네임|Spitzname|Pseudo|Apodo|Apelido|Soprannome
steps|Steps|步|步|手順|단계|Schritte|Étapes|Pasos|Passos|Passi
settings|Settings|设置|設定|設定|설정|Einstellungen|Réglages|Ajustes|Ajustes|Impostazioni
language|Language|语言|語言|言語|언어|Sprache|Langue|Idioma|Idioma|Lingua
privacy|Privacy Policy|隐私政策|隱私權政策|プライバシー|개인정보 처리방침|Datenschutz|Confidentialité|Privacidad|Privacidade|Privacy
audio|Sound effects|工坊音效|工坊音效|効果音|효과음|Werkstattklänge|Sons de l’atelier|Sonidos del taller|Sons da oficina|Suoni
haptics|Haptics|触觉反馈|觸覺回饋|触覚|진동|Haptik|Vibrations|Vibración|Vibração|Vibrazione
reduced|Reduce motion & flash|减少动态与闪光|減少動態與閃光|動きと光を減らす|동작 및 섬광 줄이기|Weniger Bewegung und Blitze|Réduire animations et flashs|Reducir movimiento y destellos|Reduzir movimento e flashes|Riduci movimento e lampi
mat|Cutting Mat|切割垫|切割墊|マット|매트|Schneidematte|Tapis|Tapete|Tapete|Tappetino
tutorial|Replay Tutorial|重温教程|重溫教學|練習する|튜토리얼 다시 보기|Anleitung wiederholen|Revoir le tutoriel|Repetir tutorial|Repetir tutorial|Ripeti tutorial
restore|Restore Purchases|恢复购买|恢復購買|購入を復元|구매 복원|Käufe wiederherstellen|Restaurer les achats|Restaurar compras|Restaurar compras|Ripristina acquisti
unlock|Unlock Full Workshop|解锁完整工坊|解鎖完整工坊|全工房を解放|공방 전체 열기|Werkstatt freischalten|Débloquer tout l’atelier|Desbloquea el taller|Desbloquear oficina|Sblocca l’officina
once|One payment. No subscription.|一次买断，无订阅|一次買斷，無訂閱|買い切り・定期購入なし|한 번 결제, 구독 없음|Einmal zahlen. Kein Abo.|Paiement unique, sans abonnement.|Pago único, sin suscripción.|Sem assinatura. Pague uma vez.|Pagamento unico, senza abbonamento.
more|7 more retro devices · 21 extra jobs|再添 7 台复古设备 · 21 份委托|新增 7 台復古裝置 · 21 份委託|レトロ機器7台・依頼21件追加|추가 기기 7대 · 의뢰 21건|7 weitere Geräte · 21 Aufträge|7 appareils et 21 missions en plus|7 aparatos más · 21 encargos|Mais 7 aparelhos · 21 serviços|Altri 7 dispositivi · 21 lavori
sandbox|Free teardown mode|自由拆解模式|自由拆解模式|自由分解モード|자유 분해 모드|Freies Zerlegen|Démontage libre|Desmontaje libre|Desmontagem livre|Smontaggio libero
mats|3 vintage cutting mats|3 款复古切割垫|3 款復古切割墊|マット3種|빈티지 매트 3종|3 Retro-Schneidematten|3 tapis rétro|3 tapetes retro|3 tapetes retrô|3 tappetini vintage
ads|One-time purchase · Zero ads|永久买断 · 无广告|永久買斷 · 無廣告|永久解放・広告なし|영구 구매 · 광고 없음|Einmalkauf · Keine Werbung|Achat unique · Sans pub|Compra única · Sin anuncios|Compra única · Sem anúncios|Acquisto unico · Senza pubblicità
buy|Unlock Forever|永久解锁|永久解鎖|永久解放|영구 해제|Dauerhaft freischalten|Débloquer à vie|Desbloquear para siempre|Desbloquear para sempre|Sblocca per sempre
offline|Offline. Store unavailable.|离线，无法连接商店|離線，無法連線商店|ストアに接続できません|스토어 연결 실패|Offline. Store nicht erreichbar.|Boutique hors ligne.|Tienda sin conexión.|Loja indisponível.|Negozio non disponibile.
retry|Retry|重试|重試|再試行|재시도|Erneut|Réessayer|Reintentar|Tentar de novo|Riprova
pending|Awaiting approval|等待批准|等待核准|承認待ち|승인 대기|Genehmigung ausstehend|Autorisation en attente|Pendiente|Aguardando aprovação|In attesa
none|No purchase found|未找到购买记录|找不到購買記錄|購入履歴なし|구매 내역 없음|Kein Kauf gefunden|Aucun achat trouvé|No hay compras|Nenhuma compra|Nessun acquisto
practice|Practice circuit|练习电路|練習電路|練習用回路|연습 회로|Übungsschaltung|Circuit d’essai|Circuito de práctica|Circuito de treino|Circuito di prova
unscrew|Undo the screw|拧下螺丝|卸下螺絲|ねじを外す|나사 풀기|Schraube lösen|Dévisser|Quita el tornillo|Solte o parafuso|Svita la vite
replace|Fit a new fuse|换上新保险丝|裝入新保險絲|ヒューズを交換|퓨즈 교체|Sicherung ersetzen|Changer le fusible|Cambia el fusible|Troque o fusível|Cambia il fusibile
skip|Skip|跳过|略過|スキップ|건너뛰기|Überspringen|Passer|Omitir|Pular|Salta
`)
rows(`
belt|Rubber Drive Belt|橡胶传动带|橡膠傳動帶|ゴムベルト|고무 벨트|Antriebsriemen|Courroie|Correa|Correia|Cinghia
beltInfo|Transfers motor torque to tape reels.|把马达扭矩传给卷带轮。|把馬達扭矩傳給捲帶輪。|モーターの力をリールに伝えます。|모터의 힘을 릴에 전달합니다.|Überträgt die Motorkraft auf die Spulen.|Transmet le couple du moteur aux bobines.|Transmite el par del motor a los carretes.|Transmite a força do motor aos carretéis.|Trasmette la coppia alle bobine.
contact|Battery Contact|电池触点|電池接點|電池接点|배터리 접점|Batteriekontakt|Contact de pile|Contacto de pila|Contato da pilha|Contatto batteria
contactInfo|Carries current from the cell to the circuit.|将电池电流导入电路。|將電池電流導入電路。|電池から回路に電流を流します。|전지에서 회로로 전류를 보냅니다.|Leitet Strom von der Zelle zur Schaltung.|Conduit le courant de la pile au circuit.|Lleva corriente de la pila al circuito.|Leva corrente da pilha ao circuito.|Porta corrente dalla pila al circuito.
joint|Solder Joint|焊点|焊點|はんだ接合部|납땜 접점|Lötstelle|Soudure|Soldadura|Solda|Saldatura
jointInfo|Bonds the lead to a conductive pad.|将导线固定在导电焊盘上。|將導線固定在導電焊盤上。|導線をランドに固定します。|도선을 기판 패드에 붙입니다.|Verbindet Draht und Lötfläche.|Relie le fil à la pastille conductrice.|Une el cable a la pista conductora.|Une o fio à ilha condutora.|Unisce il filo alla piazzola.
head|Playback Head|磁头|磁頭|再生ヘッド|재생 헤드|Tonkopf|Tête de lecture|Cabezal|Cabeçote|Testina
headInfo|Reads magnetic changes as an audio signal.|把磁带磁性变化转为音频信号。|將磁帶磁性變化轉為音訊。|磁気の変化を音声信号に変えます。|자기 변화를 음성 신호로 바꿉니다.|Wandelt Magnetänderungen in Tonsignale um.|Convertit les variations magnétiques en son.|Convierte cambios magnéticos en audio.|Converte variações magnéticas em áudio.|Converte le variazioni magnetiche in audio.
hub|Spindle|轮轴|輪軸|回転軸|회전축|Spindel|Axe|Eje|Eixo|Perno
hubInfo|Centers the wheel as it turns.|让转轮绕固定中心旋转。|讓轉輪繞固定中心旋轉。|回転する車輪の中心を保ちます。|바퀴 회전의 중심을 잡습니다.|Zentriert das drehende Rad.|Centre la roue en rotation.|Centra la rueda al girar.|Centraliza a roda ao girar.|Centra la ruota in rotazione.
motor|Electric Motor|电动机|馬達|モーター|모터|Elektromotor|Moteur|Motor|Motor|Motore
motorInfo|Converts electricity into rotation.|把电能转为旋转动能。|把電能轉為旋轉動能。|電気を回転運動に変えます。|전기를 회전 운동으로 바꿉니다.|Wandelt Strom in Drehung um.|Transforme le courant en rotation.|Convierte electricidad en giro.|Converte eletricidade em rotação.|Trasforma elettricità in rotazione.
capacitor|Capacitor|电容器|電容器|コンデンサー|축전기|Kondensator|Condensateur|Condensador|Capacitor|Condensatore
capacitorInfo|Stores charge to smooth voltage changes.|储存电荷以平滑电压变化。|儲存電荷以穩定電壓。|電荷を蓄えて電圧を安定させます。|전하를 저장해 전압을 안정시킵니다.|Speichert Ladung und glättet Spannung.|Stocke la charge et lisse la tension.|Almacena carga y estabiliza la tensión.|Armazena carga e estabiliza a tensão.|Accumula carica e stabilizza la tensione.
chip|Amplifier IC|放大芯片|放大晶片|増幅IC|증폭 칩|Verstärkerchip|Amplificateur|Amplificador|Amplificador|Amplificatore
chipInfo|Boosts the weak signal from the head.|放大磁头的微弱信号。|放大磁頭的微弱訊號。|ヘッドの微弱な信号を増幅します。|헤드의 약한 신호를 키웁니다.|Verstärkt das schwache Signal des Tonkopfs.|Amplifie le signal faible de la tête.|Amplifica la señal débil del cabezal.|Amplifica o sinal fraco do cabeçote.|Amplifica il segnale della testina.
resistor|Resistor|电阻|電阻|抵抗器|저항|Widerstand|Résistance|Resistencia|Resistor|Resistore
resistorInfo|Limits current through a circuit.|限制电路中的电流。|限制電路中的電流。|電流を制限します。|전류를 제한합니다.|Begrenzt den Strom.|Limite le courant.|Limita la corriente.|Limita a corrente.|Limita la corrente.
wire|Lead Wire|连接导线|連接導線|リード線|연결선|Anschlussdraht|Fil conducteur|Cable|Fio|Cavo
wireInfo|Conducts current between terminals.|在接线端之间传导电流。|在端子間傳導電流。|端子の間に電流を通します。|단자 사이로 전류를 보냅니다.|Leitet Strom zwischen Anschlüssen.|Conduit le courant entre les bornes.|Conduce corriente entre bornes.|Conduz corrente entre terminais.|Conduce corrente tra i terminali.
board|Circuit Board|印刷电路板|印刷電路板|基板|회로 기판|Leiterplatte|Circuit imprimé|Placa de circuito|Placa de circuito|Circuito stampato
boardInfo|Copper traces connect the components.|铜箔走线连接各个元件。|銅箔走線連接各個元件。|銅の配線で部品をつなぎます。|구리 배선이 부품을 연결합니다.|Kupferbahnen verbinden die Bauteile.|Les pistes de cuivre relient les pièces.|Las pistas de cobre unen las piezas.|Trilhas de cobre unem as peças.|Le piste di rame collegano i componenti.
spring|Contact Spring|接触弹簧|接點彈簧|接点ばね|접점 스프링|Kontaktfeder|Ressort de contact|Muelle de contacto|Mola de contato|Molla di contatto
springInfo|Presses the cell firmly against its terminal.|将电池压紧在触点上。|將電池壓緊在接點上。|電池を端子に押し当てます。|전지를 단자에 밀착시킵니다.|Drückt die Zelle an den Kontakt.|Maintient la pile contre la borne.|Presiona la pila contra el borne.|Pressiona a pilha no terminal.|Preme la pila sul contatto.
cell|Dry Cell|干电池|乾電池|乾電池|건전지|Batteriezelle|Pile|Pila|Pilha|Pila
cellInfo|Turns chemical energy into electricity.|把化学能转为电能。|把化學能轉為電能。|化学エネルギーを電気に変えます。|화학 에너지를 전기로 바꿉니다.|Wandelt chemische Energie in Strom um.|Convertit l’énergie chimique en électricité.|Convierte energía química en electricidad.|Converte energia química em eletricidade.|Converte energia chimica in elettricità.
mirror|Reflector|反光碗|反光罩|反射鏡|반사경|Reflektor|Réflecteur|Reflector|Refletor|Riflettore
mirrorInfo|Reflects light forward into a beam.|将光线向前汇聚成束。|將光線向前匯聚成束。|光を前方に集めます。|빛을 앞쪽으로 모읍니다.|Bündelt das Licht nach vorne.|Dirige la lumière vers l’avant.|Dirige la luz hacia delante.|Direciona a luz para a frente.|Convoglia la luce in avanti.
switch|Reed Switch|干簧开关|簧片開關|リードスイッチ|리드 스위치|Reedkontakt|Interrupteur à lames|Interruptor de láminas|Chave magnética|Interruttore reed
switchInfo|A magnetic field closes its metal contacts.|磁场使金属簧片闭合导通。|磁場使金屬簧片閉合導通。|磁力で金属接点が閉じます。|자기장으로 금속 접점이 닫힙니다.|Ein Magnetfeld schließt die Kontakte.|Un champ magnétique ferme les contacts.|Un campo magnético cierra los contactos.|Um campo magnético fecha os contatos.|Un campo magnetico chiude i contatti.
gear|Escapement Wheel|擒纵轮|擒縱輪|がんぎ車|탈진 바퀴|Hemmrad|Roue d’échappement|Rueda de escape|Roda de escape|Ruota di scappamento
gearInfo|Releases the gear train one tooth at a time.|每次释放轮系前进一齿。|每次釋放輪系前進一齒。|歯車を一歯ずつ進めます。|톱니를 한 칸씩 보냅니다.|Gibt das Räderwerk Zahn für Zahn frei.|Libère le rouage dent par dent.|Libera el tren diente a diente.|Solta a engrenagem dente a dente.|Fa avanzare il treno di un dente.
advance|Film Advance Gear|过片齿轮|過片齒輪|巻き上げ歯車|필름 기어|Filmtransportzahnrad|Pignon d’entraînement|Engranaje de avance|Engrenagem de avanço|Ingranaggio di avanzamento
advanceInfo|Moves the film to the next frame.|带动胶片前进一格。|帶動底片前進一格。|フィルムを一コマ送ります。|필름을 한 장 넘깁니다.|Transportiert den Film zum nächsten Bild.|Avance la pellicule d’une image.|Avanza un fotograma.|Avança o filme um quadro.|Fa avanzare la pellicola di un fotogramma.
coil|Mainspring|主发条|主發條|ぜんまい|태엽|Zugfeder|Ressort moteur|Muelle real|Mola principal|Molla motrice
coilInfo|Stores winding energy to drive the clock.|储存上弦能量驱动钟表。|儲存上鍊能量驅動時鐘。|巻いた力で時計を動かします。|감은 힘으로 시계를 돌립니다.|Speichert Antriebsenergie für die Uhr.|Stocke l’énergie qui entraîne le réveil.|Acumula energía para mover el reloj.|Acumula energia para mover o relógio.|Accumula energia per muovere l’orologio.
striker|Bell Striker|铃锤|鈴錘|打ち子|타종 망치|Schlaghammer|Marteau|Martillo|Martelo|Martelletto
strikerInfo|Swings between the bells to sound the alarm.|来回敲击双铃发出铃声。|來回敲擊雙鈴發出鈴聲。|左右のベルをたたきます。|양쪽 종을 번갈아 칩니다.|Schlägt abwechselnd beide Glocken an.|Frappe les deux cloches en alternance.|Golpea ambas campanas por turnos.|Bate nos dois sinos alternadamente.|Batte alternativamente sulle campane.
shutter|Shutter Blades|快门叶片|快門葉片|シャッター羽根|셔터 날개|Verschlusslamellen|Obturateur|Obturador|Obturador|Otturatore
shutterInfo|Control how long light reaches the film.|控制胶片的曝光时间。|控制底片的曝光時間。|フィルムの露光時間を決めます。|필름 노출 시간을 조절합니다.|Steuern die Belichtungszeit.|Règle le temps de pose.|Controla el tiempo de exposición.|Controla o tempo de exposição.|Regola il tempo di esposizione.
lens|Lens|镜片|鏡片|レンズ|렌즈|Objektiv|Lentille|Lente|Lente|Lente
lensInfo|Focuses light onto the film.|将光线聚焦在胶片上。|將光線聚焦在底片上。|光をフィルムに集めます。|필름에 빛을 모읍니다.|Bündelt Licht auf dem Film.|Concentre la lumière sur le film.|Enfoca la luz en la película.|Focaliza a luz no filme.|Mette a fuoco la luce sulla pellicola.
flash|Flash Contact|闪光触点|閃光接點|フラッシュ接点|플래시 접점|Blitzkontakt|Contact de flash|Contacto del flash|Contato do flash|Contatto flash
flashInfo|Triggers the flash when the shutter opens.|快门打开时触发闪光。|快門打開時觸發閃光。|シャッターに合わせて発光させます。|셔터가 열릴 때 플래시를 켭니다.|Löst den Blitz beim Öffnen aus.|Déclenche le flash à l’ouverture.|Activa el flash al abrirse el obturador.|Dispara o flash na abertura.|Attiva il flash all’apertura.
fuse|Glass Fuse|玻璃保险丝|玻璃保險絲|ガラスヒューズ|유리 퓨즈|Glassicherung|Fusible en verre|Fusible de vidrio|Fusível de vidro|Fusibile in vetro
fuseInfo|Melts to break the circuit if current is excessive.|电流过大时熔断以保护电路。|電流過大時熔斷以保護電路。|過電流で溶けて回路を切ります。|과전류 시 녹아 회로를 끊습니다.|Schmilzt bei Überstrom und trennt den Stromkreis.|Fond en cas de surintensité et coupe le courant.|Se funde si pasa demasiada corriente.|Derrete com excesso de corrente.|Fonde e interrompe la corrente eccessiva.
dial|Tuning Dial|调谐旋钮|調諧旋鈕|選局ダイヤル|튜닝 다이얼|Abstimmknopf|Molette|Dial|Seletor|Sintonia
dialInfo|Adjusts the frequency to select a station.|调节接收频率以选择电台。|調節接收頻率以選擇電台。|周波数を変えて選局します。|주파수를 바꿔 방송을 선택합니다.|Stellt die Empfangsfrequenz ein.|Règle la fréquence de réception.|Ajusta la frecuencia de recepción.|Ajusta a frequência de recepção.|Regola la frequenza di ricezione.
speaker|Loudspeaker|扬声器|揚聲器|スピーカー|스피커|Lautsprecher|Haut-parleur|Altavoz|Alto-falante|Altoparlante
speakerInfo|Vibrates a cone to produce sound.|驱动纸盆振动发声。|驅動紙盆振動發聲。|振動板を動かして音を出します。|진동판을 울려 소리를 냅니다.|Erzeugt Schall mit einer Membran.|Fait vibrer une membrane pour créer le son.|Hace vibrar un cono para producir sonido.|Vibra um cone para emitir som.|Fa vibrare un cono per produrre suono.
axle|Copper Axle|铜转轴|銅轉軸|銅の軸|구리 축|Kupferachse|Axe en cuivre|Eje de cobre|Eixo de cobre|Asse in rame
axleInfo|Carries motor rotation to the blades.|将电机转动传给扇叶。|將馬達轉動傳給扇葉。|回転を羽根に伝えます。|회전을 날개에 전달합니다.|Überträgt die Drehung auf die Flügel.|Transmet la rotation aux pales.|Transmite el giro a las aspas.|Transmite o giro às pás.|Trasmette la rotazione alle pale.
`)

rows(`
tuner|Tuner Lead|调谐器引线|調諧器導線|チューナー線|튜너 배선|Tunerleitung|Fil du tuner|Cable del sintonizador|Fio do sintonizador|Filo del sintonizzatore
tunerInfo|Carries the selected signal to the amplifier.|把选中的电台信号送至放大器。|將選取的電臺訊號送到放大器。|選局した信号を増幅器に送ります。|선택한 신호를 증폭기로 보냅니다.|Leitet das Signal zum Verstärker.|Envoie le signal choisi à l’amplificateur.|Lleva la señal al amplificador.|Leva o sinal ao amplificador.|Porta il segnale all’amplificatore.
`)
rows(`
cassetteFail|Reels stalled|卷带轮停转|捲帶輪停轉|リールが回らない|릴 정지|Spulen stehen|Bobines bloquées|Carretes parados|Carretéis parados|Bobine ferme
torchFail|Light flickers out|灯泡闪烁后熄灭|燈泡閃爍後熄滅|点滅して消える|불빛이 꺼짐|Licht flackert|Lumière vacillante|Luz intermitente|Luz piscando|Luce intermittente
clockFail|Hands jammed|指针卡住|指針卡住|針が動かない|바늘 멈춤|Zeiger klemmen|Aiguilles bloquées|Agujas atascadas|Ponteiros presos|Lancette ferme
cameraFail|Shutter stuck|快门无法打开|快門無法開啟|シャッターが開かない|셔터 고장|Verschluss klemmt|Obturateur bloqué|Obturador atascado|Obturador preso|Otturatore bloccato
radioFail|Only static|只有杂音|只有雜音|雑音のみ|잡음만 들림|Nur Rauschen|Parasites|Solo ruido|Só ruído|Solo fruscio
fanFail|Rotor seized|转子卡死|轉子卡死|回転子が固着|회전자 고착|Rotor sitzt fest|Rotor bloqué|Rotor atascado|Rotor travado|Rotore bloccato
`)
rows(`
handheld|Pocket Console|复古掌机|復古掌機|携帯ゲーム機|휴대용 게임기|Handkonsole|Console de poche|Consola portátil|Console portátil|Console portatile
turntable|Suitcase Player|手提唱机|手提唱機|トランク型蓄音機|휴대용 턴테이블|Kofferplattenspieler|Tourne-disque|Tocadiscos|Toca-discos|Giradischi
musicbox|Music Box|发条八音盒|發條音樂盒|オルゴール|오르골|Spieluhr|Boîte à musique|Caja de música|Caixa de música|Carillon
pager|Flip Pager|翻盖传呼机|掀蓋呼叫器|折りたたみ式受信機|폴더형 호출기|Klapp-Pager|Bipeur à clapet|Buscapersonas|Pager de flip|Cercapersone
handheldFail|No start-up chime|开机无提示音|開機音消失|起動音が鳴らない|시작음이 안 들려요|Kein Startton|Pas de son au démarrage|No suena al iniciar|Sem som ao ligar|Nessun suono all’avvio
turntableFail|The record skips|唱片跳针|唱片跳針|音が飛ぶ|음이 튀어요|Die Platte springt|Le disque saute|El disco salta|O disco pula|Il disco salta
musicboxFail|The tune falters|曲子断断续续|曲子斷斷續續|音が途切れる|곡이 끊겨요|Melodie stockt|Mélodie saccadée|La melodía se corta|A melodia falha|Melodia a scatti
pagerFail|No message alert|收不到消息提示|收不到訊息提示|着信音が鳴らない|알림이 안 울려요|Kein Nachrichtenton|Aucune alerte|No hay aviso|Sem alerta|Nessun avviso
letterbook|Letterbook|顾客来信簿|顧客來信簿|お便り帳|편지 모음|Briefalbum|Courrier|Álbum postal|Álbum de cartas|Epistolario
letter|A letter for you|顾客来信|顧客來信|届いた手紙|도착한 편지|Post für dich|Lettre reçue|Carta recibida|Carta recebida|Lettera ricevuta
postcard|Postcard|回信明信片|回信明信片|お礼の葉書|답장 엽서|Postkarte|Carte postale|Postal|Cartão-postal|Cartolina
finale|A letter from the workshop|工坊终章回信|工坊終章回信|工房からの返事|공방의 마지막 편지|Brief aus der Werkstatt|Lettre de l’atelier|Carta del taller|Carta da oficina|Lettera dall’officina
begin|Begin repair|开始维修|開始維修|修理を始める|수리 시작|Reparatur starten|Commencer la réparation|Empezar a reparar|Começar o reparo|Inizia a riparare
daily|Daily mystery|每日盲盒|每日盲盒|今日の謎修理|오늘의 의뢰|Tagesrätsel|Défi du jour|Reto diario|Desafio diário|Sfida del giorno
streak|Days in a row|连续完成天数|連續完成天數|連続達成日数|연속 완료 일수|Tage in Folge|Jours de suite|Días seguidos|Dias seguidos|Giorni di fila
cozy|Cozy|治愈模式|療癒模式|のんびり|힐링 모드|Gemütlich|Détente|Relajado|Relaxante|Relax
master|Master diagnosis|工匠诊断模式|工匠診斷模式|職人の診断|장인 진단 모드|Meisterdiagnose|Diagnostic expert|Diagnóstico experto|Diagnóstico mestre|Diagnosi esperta
deduce|Test, then inspect without hints|通电观察，再查百科自行判断|通電觀察，再查圖鑑自行判斷|通電後、図鑑で原因を探そう|전원을 켠 뒤 도감으로 진단하세요|Erst testen, dann selbst prüfen|Testez puis examinez sans indices|Prueba e inspecciona sin pistas|Teste e examine sem dicas|Prova e poi esamina senza aiuti
music|Workshop music|工坊音乐|工坊音樂|工房の音楽|공방 음악|Werkstattmusik|Musique de l’atelier|Música del taller|Música da oficina|Musica in officina
brass|Warm brass|温暖黄铜|溫暖黃銅|真鍮の温もり|따스한 황동|Warmes Messing|Laiton chaud|Latón cálido|Latão quente|Ottone caldo
greenMat|Green afternoon|午后绿垫|午後綠墊|午後の緑|오후의 초록|Grüner Nachmittag|Vert d’après-midi|Verde de tarde|Tarde verde|Pomeriggio verde
night|Midnight lamp|深夜台灯|深夜檯燈|夜更けのランプ|한밤의 조명|Nachtlampe|Lampe de nuit|Luz nocturna|Luz da noite|Lampada notturna
calibration|Calibration|精密校准|精密校準|微調整|정밀 조정|Feinabgleich|Calibrage|Calibración|Calibração|Taratura
tune|Slide into the green band|拖到绿色共振区|拖至綠色共振區|緑の範囲に合わせよう|녹색 구간에 맞추세요|In den grünen Bereich schieben|Visez la zone verte|Desliza a la zona verde|Arraste até a faixa verde|Scorri fino alla fascia verde
scrub|Rub side to side or hold|左右擦拭或长按|左右擦拭或長按|左右にこするか長押し|좌우로 문지르거나 길게 누르세요|Reiben oder gedrückt halten|Frottez ou appuyez longuement|Frota o mantén pulsado|Esfregue ou segure|Strofina o tieni premuto
heat|Hold to melt solder|长按加热熔锡|長按加熱熔錫|長押しで溶かそう|길게 눌러 땜납을 녹이세요|Zum Löten gedrückt halten|Maintenez pour souder|Mantén para soldar|Segure para soldar|Tieni premuto per saldare
ribbon|Display ribbon|屏幕排线|螢幕排線|液晶ケーブル|화면 리본 케이블|Displaykabel|Nappe de l’écran|Cinta de pantalla|Cabo da tela|Cavo del display
ribbonInfo|Carries the picture to the LCD.|把图像信号传给液晶屏。|傳送影像訊號到液晶螢幕。|液晶に映像を送ります。|액정에 영상을 보냅니다.|Überträgt das Bild zum Display.|Transmet l’image à l’écran.|Lleva la imagen a la pantalla.|Leva a imagem até a tela.|Trasmette l’immagine allo schermo.
slot|Cartridge slot|卡槽|卡匣槽|カートリッジ端子|카트리지 슬롯|Modulschacht|Port de cartouche|Ranura de cartucho|Entrada de cartucho|Slot cartuccia
slotInfo|Its pins read game data from the cartridge.|针脚读取卡带里的游戏数据。|接腳讀取卡匣內的遊戲資料。|端子がゲームを読み込みます。|핀이 게임 데이터를 읽습니다.|Die Kontakte lesen das Spielmodul.|Ses broches lisent les données du jeu.|Los pines leen los datos del juego.|Os pinos leem os dados do jogo.|I pin leggono i dati di gioco.
stylus|Stylus|唱针|唱針|レコード針|바늘|Abtastnadel|Diamant|Aguja|Agulha|Puntina
stylusInfo|Follows the groove and picks up vibrations.|沿唱片沟槽拾取振动。|沿唱片溝槽拾取振動。|溝をたどり振動を拾います。|홈을 따라 진동을 읽습니다.|Tastet die Plattenrille ab.|Suit le sillon et capte ses vibrations.|Recoge las vibraciones del surco.|Capta as vibrações do sulco.|Raccoglie le vibrazioni del solco.
pulley|Drive pulley|皮带轮|皮帶輪|駆動プーリー|구동 풀리|Riemenscheibe|Poulie|Polea|Polia|Puleggia
pulleyInfo|Drives the platter through a belt.|通过皮带带动转盘。|藉皮帶帶動轉盤。|ベルトで円盤を回します。|벨트로 턴테이블을 돌립니다.|Treibt über den Riemen den Teller an.|Entraîne le plateau via la courroie.|Mueve el plato con una correa.|Move o prato pela correia.|Fa girare il piatto tramite la cinghia.
arm|Tonearm|唱臂|唱臂|トーンアーム|톤암|Tonarm|Bras de lecture|Brazo|Braço|Braccio
armInfo|Balances the needle against the record.|平衡唱针压在唱片上的力度。|平衡唱針施加的壓力。|針圧を保ちます。|바늘의 압력을 조절합니다.|Hält den Nadeldruck im Gleichgewicht.|Équilibre la pression du diamant.|Equilibra la presión de la aguja.|Equilibra a pressão da agulha.|Bilancia la pressione della puntina.
amp|Amplifier board|功放板|功放板|アンプ基板|앰프 기판|Verstärkerplatine|Carte ampli|Amplificador|Amplificador|Amplificatore
ampInfo|Boosts the tiny signal to drive a speaker.|放大微弱信号来驱动扬声器。|放大微弱訊號以驅動喇叭。|信号を増幅しスピーカーを鳴らします。|신호를 키워 스피커를 울립니다.|Verstärkt das Signal für den Lautsprecher.|Amplifie le signal pour le haut-parleur.|Amplifica la señal para el altavoz.|Amplifica o sinal para o alto-falante.|Amplifica il segnale per l’altoparlante.
`)
rows(`
comb|Steel comb|钢片音梳|鋼片音梳|櫛歯|강철 빗살|Stahlkamm|Peigne en acier|Peine de acero|Pente de aço|Pettine d’acciaio
combInfo|Each steel tooth vibrates at its own pitch.|每片钢齿振动出不同音高。|每片鋼齒振動出不同音高。|歯ごとに違う音が響きます。|빗살마다 다른 높이의 소리를 냅니다.|Jede Zinke erzeugt einen eigenen Ton.|Chaque lame donne une note différente.|Cada diente produce una nota distinta.|Cada dente produz uma nota diferente.|Ogni dente produce una nota diversa.
barrel|Spring barrel|主发条盒|主發條盒|香箱|태엽통|Federhaus|Barillet|Barrilete|Tambor da mola|Bariletto
barrelInfo|Houses the spring that powers the tune.|内藏为乐曲提供动力的发条。|內藏驅動樂曲的發條。|演奏の動力となるぜんまいを収めます。|연주에 힘을 주는 태엽이 들어 있습니다.|Enthält die Feder für den Antrieb.|Contient le ressort moteur.|Contiene el muelle que mueve el mecanismo.|Abriga a mola que move o mecanismo.|Contiene la molla motrice.
governor|Speed governor|调速飞轮|調速飛輪|調速機|조속기|Fliehkraftregler|Régulateur|Regulador|Regulador|Regolatore
governorInfo|Brakes the gears to keep a steady tempo.|给齿轮减速，保持节拍稳定。|為齒輪減速，穩定節拍。|歯車に抵抗をかけてテンポを保ちます。|기어를 늦춰 박자를 유지합니다.|Bremst die Räder für ein gleichmäßiges Tempo.|Freine les roues pour stabiliser le tempo.|Frena las ruedas para mantener el ritmo.|Freia as engrenagens para manter o ritmo.|Frena gli ingranaggi per tenere il tempo.
cylinder|Pinned cylinder|黄铜针筒|黃銅針筒|ピンシリンダー|핀 실린더|Stiftwalze|Cylindre à picots|Cilindro de púas|Cilindro de pinos|Cilindro a pioli
cylinderInfo|The pins pluck the comb in sequence.|凸针依次拨动音梳。|凸針依次撥動音梳。|ピンが順に櫛歯を弾きます。|핀이 순서대로 빗살을 튕깁니다.|Die Stifte zupfen die Zinken nacheinander.|Les picots pincent les lames tour à tour.|Las púas pulsan los dientes en orden.|Os pinos tocam os dentes em sequência.|I pioli pizzicano i denti in sequenza.
key|Winding key|发条钥匙|發條鑰匙|巻き鍵|태엽 열쇠|Aufziehschlüssel|Clé de remontage|Llave de cuerda|Chave de corda|Chiave di carica
keyInfo|Turn to store energy in the mainspring.|转动钥匙，给主发条储能。|轉動鑰匙，為主發條儲能。|回すとぜんまいが巻かれます。|돌려서 태엽을 감습니다.|Spannt die Antriebsfeder.|Remonte le ressort moteur.|Da cuerda al muelle principal.|Dá corda à mola principal.|Carica la molla motrice.
hinge|Hinge cable|转轴排线|轉軸排線|ヒンジケーブル|힌지 케이블|Scharnierkabel|Nappe de charnière|Cable de bisagra|Cabo da dobradiça|Cavo della cerniera
hingeInfo|Flexes to keep both halves connected.|随翻盖弯折，连接上下机身。|隨掀蓋彎折，連接上下機身。|開閉に合わせて曲がり上下をつなぎます。|접히면서 위아래를 연결합니다.|Verbindet beim Klappen beide Hälften.|Relie les deux volets même en mouvement.|Une las dos mitades al abrir y cerrar.|Liga as duas metades mesmo ao dobrar.|Collega le due metà anche in movimento.
keys|Backlit keypad|背光按键|背光按鍵|照明付きキー|조명 키패드|Leuchttasten|Clavier éclairé|Teclado iluminado|Teclado iluminado|Tasti illuminati
keysInfo|Lets you scroll through messages in the dark.|让人能在暗处翻阅消息。|方便在暗處翻閱訊息。|暗い場所でもメッセージを送れます。|어둠 속에서도 메시지를 넘깁니다.|Blättert im Dunkeln durch Nachrichten.|Permet de lire les messages dans le noir.|Permite ver mensajes a oscuras.|Permite ler mensagens no escuro.|Permette di scorrere i messaggi al buio.
antenna|Antenna|天线|天線|アンテナ|안테나|Antenne|Antenne|Antena|Antena|Antenna
antennaInfo|Picks up incoming radio signals.|接收空中的无线电信号。|接收無線電訊號。|電波を受信します。|전파를 수신합니다.|Empfängt Funksignale.|Capte les signaux radio.|Recibe señales de radio.|Recebe sinais de rádio.|Riceve segnali radio.
earpiece|Earpiece|听筒|聽筒|受話口|수화부|Hörkapsel|Écouteur|Auricular|Fone|Auricolare
earpieceInfo|Plays an alert when a message arrives.|来信时发出提示音。|收到訊息時發出提示音。|着信音を鳴らします。|메시지가 오면 알림을 울립니다.|Gibt den Nachrichtenton aus.|Émet un son à chaque message.|Suena al llegar un mensaje.|Emite um som ao receber mensagens.|Suona all’arrivo di un messaggio.
`)
rows(`
ok|POWER OK|通电正常|通電正常|通電確認|전원 정상|Strom OK|Sous tension|Encendido|Ligado|Acceso
tested|TESTED|检测|檢測|動作|점검|Geprüft|Testé|Probado|Testado|Testato
repaired|REPAIRED|修复完成|修復完成|修理済み|수리 완료|Repariert|Réparé|Reparado|Consertado|Riparato
guide|Rings mark faulty parts|亮圈标出故障零件|亮圈標出故障零件|故障箇所を丸で表示|고장 부품에 원 표시|Ringe markieren die Defekte|Les cercles indiquent les pannes|Los círculos señalan las averías|Círculos indicam as falhas|I cerchi indicano i guasti
badges|Daily badges|每日徽章|每日徽章|毎日のバッジ|일일 배지|Tagesabzeichen|Badges du jour|Insignias diarias|Emblemas diários|Distintivi giornalieri
`)
