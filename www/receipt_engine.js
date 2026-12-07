/**
 * RECEIPT ENGINE v2.0 - Terinspirasi dari arsitektur com.trf.bt
 * Mendukung 4 Templat Utama:
 * 1. TRANSFER (preview): Struk EDC Transfer Bank / E-Wallet
 * 2. TOKEN_PLN (preview_pln): Struk Prabayar Token Listrik PLN (20 digit besar)
 * 3. TAGIHAN_BILL (preview_bill): Struk Pascabayar (PLN Bulanan, PDAM, BPJS, Internet/TV)
 * 4. PULSA_PPOB (preview): Struk Pulsa, Paket Data, Topup & Pembayaran Umum
 */
const ReceiptEngine = {
  getConfig() {
    return {
      namaKonter: (localStorage.getItem('cfg_nama') || 'HESA JAYA CELL').toUpperCase(),
      lokasiKonter: (localStorage.getItem('cfg_alamat') || 'SOGE - PANIMBANG').toUpperCase(),
      pengirimDefault: (localStorage.getItem('cfg_pengirim') || 'HERI SETIAWAN').toUpperCase(),
      tidDefault: (localStorage.getItem('cfg_tid') || '8DC5BA').toUpperCase(),
      footerText: (localStorage.getItem('cfg_footer') || 'TERIMA KASIH').toUpperCase(),
      lebarKertas: parseInt(localStorage.getItem('cfg_lebar') || '32', 10),
      boldAll: localStorage.getItem('cfg_bold_all') === '1',
      feedLines: parseInt(localStorage.getItem('cfg_feed') || '3', 10),
      logoData: localStorage.getItem('cfg_logo') || ''
    };
  },

  formatRp(n) {
    const val = parseInt(String(n || 0).replace(/[^0-9-]/g, ''), 10) || 0;
    return 'RP ' + val.toLocaleString('id-ID');
  },

  formatTokenBlocks(rawDigits) {
    const clean = (rawDigits || '').replace(/\D/g, '');
    if (!clean) return '0000 0000 0000\n0000 0000';
    const blocks = clean.match(/.{1,4}/g) || [];
    const line1 = blocks.slice(0, 3).join(' ');
    const line2 = blocks.slice(3, 5).join(' ');
    return line2 ? (line1 + '\n' + line2) : line1;
  },

  padColon(label, val, colWidth, maxW) {
    const safeVal = String(val === undefined || val === null || val === '' ? '-' : val);
    const left = label.padEnd(colWidth, ' ');
    const full = left + ': ' + safeVal;
    if (full.length <= maxW) return full;
    const avail = maxW - (colWidth + 2);
    if (avail <= 4) return left + ':\n  ' + safeVal;
    let res = left + ': ' + safeVal.slice(0, avail);
    let rem = safeVal.slice(avail);
    while (rem.length > 0) {
      res += '\n' + ' '.repeat(colWidth + 2) + rem.slice(0, avail);
      rem = rem.slice(avail);
    }
    return res;
  },

  lrRow(leftStr, rightStr, maxW) {
    const l = String(leftStr || '');
    const r = String(rightStr || '');
    const space = maxW - l.length - r.length;
    if (space >= 1) return l + ' '.repeat(space) + r;
    return l + ' ' + r;
  },

  buildLines(data) {
    const cfg = this.getConfig();
    const w = cfg.lebarKertas;
    const dash = '-'.repeat(w);
    const eqDash = '='.repeat(w);
    const lines = [];

    if (cfg.logoData) lines.push({ type: 'logo' });
    lines.push({ type: 'bold_center', text: cfg.namaKonter });
    if (cfg.lokasiKonter) lines.push({ type: 'center', text: cfg.lokasiKonter });
    lines.push({ type: 'blank' });

    let summaryTitle = '';
    let totalAmount = 0;

    if (data.kind === 'TRANSFER') {
      const jumlah = parseInt(data.jumlah || 0, 10);
      const admin = parseInt(data.admin || 0, 10);
      const total = jumlah + admin;
      totalAmount = total;
      summaryTitle = `TF ${data.bankTujuan || 'BANK'} - ${data.penerima || 'PENERIMA'}`;

      const col = 13;
      lines.push({ type: 'bold_center', text: 'BUKTI TRANSAKSI' });
      lines.push({ type: 'center', text: data.tanggal });
      lines.push({ type: 'left', text: dash });
      lines.push({ type: 'left', text: this.padColon('TID TERMINAL', data.tid || cfg.tidDefault, col, w) });
      lines.push({ type: 'left', text: this.padColon('NO REF', data.noRef, col, w) });
      lines.push({ type: 'left', text: dash });
      lines.push({ type: 'left', text: this.padColon('TRANSAKSI', data.transaksi || 'TRANSFER BANK', col, w) });
      lines.push({ type: 'left', text: this.padColon('BANK TUJUAN', data.bankTujuan, col, w) });
      lines.push({ type: 'left', text: this.padColon('NO REKENING', data.noRekening, col, w) });
      lines.push({ type: 'left', text: this.padColon('PENERIMA', data.penerima, col, w) });
      lines.push({ type: 'left', text: this.padColon('PENGIRIM', data.pengirim || cfg.pengirimDefault, col, w) });
      lines.push({ type: 'left', text: dash });
      lines.push({ type: 'left', text: this.lrRow('NOMINAL', this.formatRp(jumlah), w) });
      if (admin > 0) {
        lines.push({ type: 'left', text: this.lrRow('BIAYA ADMIN', this.formatRp(admin), w) });
      }
      lines.push({ type: 'left', text: eqDash });
      lines.push({ type: 'bold_left', text: this.lrRow('TOTAL BAYAR', this.formatRp(total), w) });
      lines.push({ type: 'left', text: eqDash });
      lines.push({ type: 'bold_center', text: '** ' + (data.status || 'TRANSAKSI SUKSES') + ' **' });
      lines.push({ type: 'center', text: cfg.footerText });

    } else if (data.kind === 'TOKEN_PLN') {
      const nominal = parseInt(data.nominal || 0, 10);
      const admin = parseInt(data.admin || 0, 10);
      const total = nominal + admin;
      totalAmount = total;
      summaryTitle = `TOKEN PLN - ${data.nama || data.meter}`;

      const col = 7;
      lines.push({ type: 'bold_center', text: 'STRUK PEMBELIAN TOKEN PLN' });
      lines.push({ type: 'center', text: data.tanggal });
      lines.push({ type: 'left', text: dash });
      lines.push({ type: 'left', text: this.padColon('METER', data.meter, col, w) });
      lines.push({ type: 'left', text: this.padColon('IDPEL', data.idpel || data.meter, col, w) });
      lines.push({ type: 'left', text: this.padColon('NAMA', data.nama, col, w) });
      lines.push({ type: 'left', text: this.padColon('TRF/DY', data.trfDy || 'R1M /000000900 VA', col, w) });
      lines.push({ type: 'left', text: this.padColon('KWH', data.kwh, col, w) });
      lines.push({ type: 'left', text: dash });
      lines.push({ type: 'center', text: 'TOKEN:' });
      lines.push({ type: 'token_big', text: this.formatTokenBlocks(data.token) });
      lines.push({ type: 'left', text: dash });
      lines.push({ type: 'left', text: this.lrRow('RP TOKEN', this.formatRp(nominal), w) });
      if (admin > 0) {
        lines.push({ type: 'left', text: this.lrRow('ADMIN BANK', this.formatRp(admin), w) });
      }
      lines.push({ type: 'left', text: eqDash });
      lines.push({ type: 'bold_left', text: this.lrRow('TOTAL BAYAR', this.formatRp(total), w) });
      lines.push({ type: 'left', text: 'NO REF: ' + (data.sn || '-') });
      lines.push({ type: 'blank' });
      lines.push({ type: 'bold_center', text: '** TRANSAKSI BERHASIL **' });
      lines.push({ type: 'center', text: 'PLN menyatakan struk ini' });
      lines.push({ type: 'center', text: 'sebagai bukti pembayaran sah' });
      lines.push({ type: 'center', text: cfg.footerText });

    } else if (data.kind === 'TAGIHAN_BILL') {
      // TEMPLAT KHUSUS TAGIHAN (preview_bill.html): PLN Pascabayar, PDAM, BPJS, Internet
      const tagihan = parseInt(data.tagihan || 0, 10);
      const denda = parseInt(data.denda || 0, 10);
      const admin = parseInt(data.admin || 0, 10);
      const total = tagihan + denda + admin;
      totalAmount = total;
      const jenisTagihan = (data.jenisTagihan || 'TAGIHAN LISTRIK PLN').toUpperCase();
      summaryTitle = `${jenisTagihan} - ${data.nama || data.idpel}`;

      const col = 10;
      lines.push({ type: 'bold_center', text: 'STRUK PEMBAYARAN ' + jenisTagihan });
      lines.push({ type: 'center', text: data.tanggal });
      lines.push({ type: 'left', text: dash });
      lines.push({ type: 'left', text: this.padColon('ID PEL', data.idpel, col, w) });
      lines.push({ type: 'left', text: this.padColon('NAMA', data.nama, col, w) });
      if (data.tarifDaya) lines.push({ type: 'left', text: this.padColon('TRF/DAYA', data.tarifDaya, col, w) });
      if (data.periode) lines.push({ type: 'left', text: this.padColon('BL/TH', data.periode, col, w) });
      if (data.standMeter) lines.push({ type: 'left', text: this.padColon('STAND MTR', data.standMeter, col, w) });
      lines.push({ type: 'left', text: this.padColon('NO REF', data.noRef, col, w) });
      lines.push({ type: 'left', text: dash });
      lines.push({ type: 'left', text: this.lrRow('RP TAGIHAN', this.formatRp(tagihan), w) });
      if (denda > 0) {
        lines.push({ type: 'left', text: this.lrRow('DENDA', this.formatRp(denda), w) });
      }
      lines.push({ type: 'left', text: this.lrRow('ADMIN BANK', this.formatRp(admin), w) });
      lines.push({ type: 'left', text: eqDash });
      lines.push({ type: 'bold_left', text: this.lrRow('TOTAL BAYAR', this.formatRp(total), w) });
      lines.push({ type: 'left', text: eqDash });
      lines.push({ type: 'bold_center', text: '** LUNAS / BERHASIL **' });
      lines.push({ type: 'center', text: 'Simpan struk ini sebagai' });
      lines.push({ type: 'center', text: 'bukti pembayaran yang sah' });
      lines.push({ type: 'center', text: cfg.footerText });

    } else {
      // PULSA / PAKET DATA / E-WALLET TOPUP
      const jumlah = parseInt(data.jumlah || 0, 10);
      const admin = parseInt(data.admin || 0, 10);
      const total = jumlah + admin;
      totalAmount = total;
      summaryTitle = `${data.produk || data.transaksi || 'PULSA'} - ${data.noTujuan}`;

      const col = 12;
      lines.push({ type: 'bold_center', text: 'BUKTI TRANSAKSI PPOB' });
      lines.push({ type: 'center', text: data.tanggal });
      lines.push({ type: 'left', text: dash });
      lines.push({ type: 'left', text: this.padColon('TID', data.tid || cfg.tidDefault, col, w) });
      lines.push({ type: 'left', text: this.padColon('NO REF', data.noRef, col, w) });
      lines.push({ type: 'left', text: dash });
      lines.push({ type: 'left', text: this.padColon('TRANSAKSI', data.transaksi || 'ISI ULANG PULSA', col, w) });
      lines.push({ type: 'left', text: this.padColon('PRODUK', data.produk, col, w) });
      lines.push({ type: 'left', text: this.padColon('NO TUJUAN', data.noTujuan, col, w) });
      if (data.nama && data.nama !== '-') {
        lines.push({ type: 'left', text: this.padColon('NAMA', data.nama, col, w) });
      }
      if (data.sn) {
        lines.push({ type: 'left', text: this.padColon('SN / VCH', data.sn, col, w) });
      }
      lines.push({ type: 'left', text: dash });
      lines.push({ type: 'left', text: this.lrRow('HARGA', this.formatRp(jumlah), w) });
      if (admin > 0) {
        lines.push({ type: 'left', text: this.lrRow('ADMIN', this.formatRp(admin), w) });
      }
      lines.push({ type: 'left', text: eqDash });
      lines.push({ type: 'bold_left', text: this.lrRow('TOTAL BAYAR', this.formatRp(total), w) });
      lines.push({ type: 'left', text: eqDash });
      lines.push({ type: 'bold_center', text: '** TRANSAKSI SUKSES **' });
      lines.push({ type: 'center', text: cfg.footerText });
    }

    return { lines, summaryTitle, totalAmount };
  },

  buildEscPosPayload(lines) {
    const cfg = this.getConfig();
    const INIT = '\x1B\x40';
    const ALIGN_LEFT = '\x1B\x61\x00';
    const ALIGN_CENTER = '\x1B\x61\x01';
    const BOLD_ON = '\x1B\x45\x01';
    const BOLD_OFF = '\x1B\x45\x00';
    const SIZE_NORMAL = '\x1D\x21\x00';
    const SIZE_TALL_BOLD = '\x1D\x21\x01';

    const baseBold = cfg.boldAll ? BOLD_ON : BOLD_OFF;
    let esc = INIT;

    lines.forEach(ln => {
      if (ln.type === 'blank') {
        esc += '\n';
      } else if (ln.type === 'bold_center') {
        esc += ALIGN_CENTER + BOLD_ON + SIZE_NORMAL + ln.text + '\n' + baseBold;
      } else if (ln.type === 'center') {
        esc += ALIGN_CENTER + baseBold + SIZE_NORMAL + ln.text + '\n';
      } else if (ln.type === 'token_big') {
        esc += ALIGN_CENTER + BOLD_ON + SIZE_TALL_BOLD + ln.text + '\n' + SIZE_NORMAL + baseBold;
      } else if (ln.type === 'bold_left') {
        esc += ALIGN_LEFT + BOLD_ON + SIZE_NORMAL + ln.text + '\n' + baseBold;
      } else if (ln.type === 'left') {
        esc += ALIGN_LEFT + baseBold + SIZE_NORMAL + ln.text + '\n';
      }
    });

    esc += '\n'.repeat(Math.max(2, cfg.feedLines));
    return esc;
  }
};
