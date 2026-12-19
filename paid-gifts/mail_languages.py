"""Approved stock templates use the same labels as the private call viewer."""

COPY = {
    "es": {
        "headings": ("Tu regalo de Papá Noel está listo", "Tus regalos de Papá Noel están listos"),
        "steps": ("Abre la llamada en el navegador de tu móvil y sube el volumen. "
                  "Elige cuándo sonará el teléfono, toca «Preparar la sorpresa» y deja la página abierta. "
                  "Cuando suene, deja que tu peque toque «Aceptar». Al terminar el vídeo, toca el sobre para abrir la carta de Papá Noel."),
        "help": "Si la llamada no se abre, copia el enlace de la llamada y pégalo en el navegador que venía instalado en tu móvil.",
        "html_help": "Si la llamada no se abre, mantén pulsado el botón rojo, copia el enlace y pégalo en el navegador que venía instalado en tu móvil.",
        "title": "Una llamada para {name}",
        "labels": ("Abrir la llamada de Papá Noel", "Descargar el vídeo", "Descargar la tarjeta de recuerdo"),
        "expires": "Enlaces válidos hasta el {date}.",
        "privacy": ("No compartas estos enlaces. Quien tenga el enlace podrá abrir el regalo. "
                    "Guarda el vídeo y la tarjeta en PDF antes de que caduquen los enlaces."),
        "disclosure": ("Es una llamada simulada en el navegador con un vídeo pregrabado creado con IA. "
                       "Papá Noel no puede ver ni oír a tu peque. El MP4 descargado no incluye el timbre ni los botones."),
        "contact": "¿Necesitas ayuda? Responde a este correo o escribe a {email}.",
    },
    "de": {
        "headings": ("Dein Geschenk vom Weihnachtsmann ist fertig", "Deine Geschenke vom Weihnachtsmann sind fertig"),
        "steps": ("Öffne den Anruf im vorinstallierten Browser deines Handys und stell den Medienton laut. "
                  "Wähle, wann es klingeln soll, tippe auf „Überraschung starten“ und lass die Seite geöffnet. "
                  "Wenn es klingelt, darf dein Kind auf „Annehmen“ tippen. Nach dem Video öffnet ihr den Brief mit einem Tipp auf den Umschlag."),
        "help": "Falls sich der Anruf nicht öffnet, kopiere den Link zum Anruf und füge ihn in den vorinstallierten Browser deines Handys ein.",
        "html_help": "Falls sich der Anruf nicht öffnet, halte die rote Schaltfläche gedrückt, kopiere den Link und füge ihn in den vorinstallierten Browser deines Handys ein.",
        "title": "Ein Anruf für {name}",
        "labels": ("Anruf vom Weihnachtsmann öffnen", "Video herunterladen", "Erinnerungskarte herunterladen"),
        "expires": "Links gültig bis {date}.",
        "privacy": ("Behalte diese Links für dich. Wer den Link hat, kann das Geschenk öffnen. "
                    "Speichere das Video und die PDF-Karte, bevor die Links ablaufen."),
        "disclosure": ("Der Browser simuliert einen Anruf mit einem vorab erstellten KI-Video. "
                       "Der Weihnachtsmann kann dein Kind weder sehen noch hören. Die heruntergeladene MP4-Datei enthält keinen Klingelton und keine Anruftasten."),
        "contact": "Brauchst du Hilfe? Antworte auf diese E-Mail oder schreibe an {email}.",
    },
    "ja": {
        "headings": ("サンタさんからのギフトが届きました", "サンタさんからのおふたり分のギフトが届きました"),
        "steps": ("スマホ標準のブラウザで通話ページを開き、メディアの音量を上げてください。"
                  "着信までの時間を選び、「サプライズを始める」をタップしてそのままお待ちください。"
                  "着信音が鳴ったら、お子さまに「応答」をタップしてもらいましょう。動画が終わったら、封筒をタップすると手紙が開きます。"),
        "help": "通話ページが開かないときは、通話用のリンクをコピーしてスマホ標準のブラウザに貼り付けてください。",
        "html_help": "通話ページが開かないときは、赤いボタンを長押ししてリンクをコピーし、スマホ標準のブラウザに貼り付けてください。",
        "title": "{name}への電話",
        "labels": ("サンタさんからの通話ページを開く", "動画をダウンロード", "記念カードをダウンロード"),
        "expires": "リンクの有効期限は {date} です。",
        "privacy": ("リンクを知っている人はギフトを開けます。第三者には共有せず、期限までに動画と印刷用のPDFカードを保存してください。"),
        "disclosure": ("ブラウザ上で事前に作成したAI動画を再生する模擬通話です。お子さまの映像や声はサンタさんには届きません。"
                       "ダウンロードしたMP4には、着信音や応答ボタンは含まれません。"),
        "contact": "ご不明な点は、このメールに返信するか、{email} までご連絡ください。",
    },
}
