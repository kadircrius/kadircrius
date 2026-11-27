registerPlugin({
    name: 'KADIRCRIUS Turkce Muzik Sistemi v8.0',
    version: '8.0',
    description: 'Tam Turkce sirali muzik kuyrugu ve kontrol komutlari (!yardim)',
    author: 'KADIRCRIUS',
    vars: []
}, function(_, config) {
    var event = require('event');
    var media = require('media');
    var audio = require('audio');

    var queue = [];
    var isPlaying = false;
    var isPaused = false;
    var currentItem = null;

    function playNext() {
        if (queue.length === 0) {
            isPlaying = false;
            isPaused = false;
            currentItem = null;
            return;
        }
        currentItem = queue.shift();
        isPlaying = true;
        isPaused = false;

        var streamUrl = 'http://127.0.0.1:8099/stream?q=' + encodeURIComponent(currentItem.query);
        media.playURL(streamUrl);
        if (currentItem.channel) {
            currentItem.channel.chat('[b][color=#00aa00]Simdi Caliyor:[/color][/b] ' + currentItem.title + ' [i](Isteyen: ' + currentItem.requester + ')[/i]');
        }
    }

    event.on('trackEnd', function() {
        if (isPlaying && !isPaused) {
            setTimeout(playNext, 800);
        }
    });

    event.on('chat', function(ev) {
        var msg = (ev.text || '').trim();
        var ch = ev.channel;
        var user = ev.client ? ev.client.name() : 'Kullanici';
        if (!ch || !msg) return;

        var lower = msg.toLowerCase();

        if (lower === '!yardım' || lower === '!yardim' || lower === '!komutlar') {
            ch.chat(
                '\n[b][color=#0088ff]=== KADIRCRIUS MUZIK BOTU KOMUTLARI ===[/color][/b]\n' +
                '[b]!ara <sarki/link>[/b] : Sarki acar veya siraya ekler.\n' +
                '[b]!atla[/b] : Calan sarkiyi gecer, siradakine baslar.\n' +
                '[b]!dur[/b] : Muzigi duraklatir.\n' +
                '[b]!devam[/b] : Durdurulan sarkiyi devam ettirir.\n' +
                '[b]!liste[/b] veya [b]!sıra[/b] : Calan ve siradaki sarkilari gosterir.\n' +
                '[b]!çalan[/b] : Su an calan sarkiyi ve isteyen kisiyi gosterir.\n' +
                '[b]!sil <no>[/b] : Siradaki numarali sarkiyi listeden siler (Orn: !sil 2).\n' +
                '[b]!ses <0-100>[/b] : Botun ses seviyesini ayarlar (Orn: !ses 40).\n' +
                '[b]!temizle[/b] : Tum sirayi siler ve muzigi tamamen kapatir.'
            );
        } else if (lower.indexOf('!ara ') === 0) {
            var query = msg.substring(5).trim();
            if (!query) {
                ch.chat('Kullanim: [b]!ara <sarki adi veya YouTube linki>[/b]');
                return;
            }
            queue.push({ query: query, title: query, requester: user, channel: ch });
            if (!isPlaying) {
                ch.chat('Araniyor ve baslatiliyor: [b]' + query + '[/b]');
                playNext();
            } else {
                ch.chat('[b]Siraya eklendi (Sira #' + queue.length + '):[/b] ' + query + ' [i](' + user + ')[/i]');
            }
        } else if (lower === '!atla') {
            if (!isPlaying && queue.length === 0) {
                ch.chat('Su an calan veya sirada bekleyen sarki yok.');
                return;
            }
            ch.chat('Sarki atlandi [i](' + user + ')[/i].');
            isPaused = false;
            media.stop();
            setTimeout(playNext, 500);
        } else if (lower === '!dur') {
            if (!isPlaying || isPaused) {
                ch.chat('Su an aktif calan bir sarki yok.');
                return;
            }
            isPaused = true;
            media.stop();
            ch.chat('Muzik durduruldu. Devam etmek icin [b]!devam[/b] yazin.');
        } else if (lower === '!devam') {
            if (!isPaused || !currentItem) {
                ch.chat('Duraklatilmis bir sarki bulunmuyor.');
                return;
            }
            isPaused = false;
            var resumeUrl = 'http://127.0.0.1:8099/stream?q=' + encodeURIComponent(currentItem.query);
            media.playURL(resumeUrl);
            ch.chat('Devam ediliyor: [b]' + currentItem.title + '[/b]');
        } else if (lower === '!çalan' || lower === '!calan' || lower === '!neçalıyor' || lower === '!necaliyor') {
            if (!isPlaying || !currentItem) {
                ch.chat('Su an herhangi bir sarki calmiyor.');
                return;
            }
            ch.chat('[b]Su An Calan:[/b] ' + currentItem.title + ' [i](Isteyen: ' + currentItem.requester + ')[/i]');
        } else if (lower === '!liste' || lower === '!sıra' || lower === '!sira') {
            if (!isPlaying && queue.length === 0) {
                ch.chat('Calma listesi su an bos.');
                return;
            }
            var listMsg = '\n[b]Su An Calan:[/b] ' + (currentItem ? currentItem.title + ' (' + currentItem.requester + ')' : 'Yok');
            if (queue.length > 0) {
                listMsg += '\n[b]Siradaki Sarkilar:[/b]';
                for (var i = 0; i < queue.length; i++) {
                    listMsg += '\n' + (i + 1) + '. ' + queue[i].title + ' [i](' + queue[i].requester + ')[/i]';
                }
            }
            ch.chat(listMsg);
        } else if (lower.indexOf('!sil ') === 0) {
            var idx = parseInt(msg.substring(5).trim(), 10);
            if (isNaN(idx) || idx < 1 || idx > queue.length) {
                ch.chat('Gecersiz sira numarasi. Listeyi gormek icin [b]!liste[/b] yazin.');
                return;
            }
            var removed = queue.splice(idx - 1, 1)[0];
            ch.chat('Siradan silindi: [b]' + removed.title + '[/b] [i](' + user + ')[/i]');
        } else if (lower.indexOf('!ses ') === 0) {
            var vol = parseInt(msg.substring(5).trim(), 10);
            if (isNaN(vol) || vol < 0 || vol > 100) {
                ch.chat('Ses seviyesi 0 ile 100 arasinda olmalidir. Ornek: [b]!ses 50[/b]');
                return;
            }
            audio.setVolume(vol);
            ch.chat('Ses seviyesi [b]%' + vol + '[/b] olarak ayarlandi [i](' + user + ')[/i].');
        } else if (lower === '!temizle') {
            queue = [];
            isPlaying = false;
            isPaused = false;
            currentItem = null;
            media.stop();
            ch.chat('Calma listesi tamamen temizlendi ve muzik kapatildi [i](' + user + ')[/i].');
        }
    });
});
