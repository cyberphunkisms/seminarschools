'use strict';
(() => {
//---------------------------------------------------------------------
//
// QR Code Generator for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//  http://www.opensource.org/licenses/mit-license.php
//
// The word 'QR Code' is registered trademark of
// DENSO WAVE INCORPORATED
//  http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------

var qrcode = function() {

  //---------------------------------------------------------------------
  // qrcode
  //---------------------------------------------------------------------

  /**
   * qrcode
   * @param typeNumber 1 to 40
   * @param errorCorrectionLevel 'L','M','Q','H'
   */
  var qrcode = function(typeNumber, errorCorrectionLevel) {

    var PAD0 = 0xEC;
    var PAD1 = 0x11;

    var _typeNumber = typeNumber;
    var _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
    var _modules = null;
    var _moduleCount = 0;
    var _dataCache = null;
    var _dataList = [];

    var _this = {};

    var makeImpl = function(test, maskPattern) {

      _moduleCount = _typeNumber * 4 + 17;
      _modules = function(moduleCount) {
        var modules = new Array(moduleCount);
        for (var row = 0; row < moduleCount; row += 1) {
          modules[row] = new Array(moduleCount);
          for (var col = 0; col < moduleCount; col += 1) {
            modules[row][col] = null;
          }
        }
        return modules;
      }(_moduleCount);

      setupPositionProbePattern(0, 0);
      setupPositionProbePattern(_moduleCount - 7, 0);
      setupPositionProbePattern(0, _moduleCount - 7);
      setupPositionAdjustPattern();
      setupTimingPattern();
      setupTypeInfo(test, maskPattern);

      if (_typeNumber >= 7) {
        setupTypeNumber(test);
      }

      if (_dataCache == null) {
        _dataCache = createData(_typeNumber, _errorCorrectionLevel, _dataList);
      }

      mapData(_dataCache, maskPattern);
    };

    var setupPositionProbePattern = function(row, col) {

      for (var r = -1; r <= 7; r += 1) {

        if (row + r <= -1 || _moduleCount <= row + r) continue;

        for (var c = -1; c <= 7; c += 1) {

          if (col + c <= -1 || _moduleCount <= col + c) continue;

          if ( (0 <= r && r <= 6 && (c == 0 || c == 6) )
              || (0 <= c && c <= 6 && (r == 0 || r == 6) )
              || (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
            _modules[row + r][col + c] = true;
          } else {
            _modules[row + r][col + c] = false;
          }
        }
      }
    };

    var getBestMaskPattern = function() {

      var minLostPoint = 0;
      var pattern = 0;

      for (var i = 0; i < 8; i += 1) {

        makeImpl(true, i);

        var lostPoint = QRUtil.getLostPoint(_this);

        if (i == 0 || minLostPoint > lostPoint) {
          minLostPoint = lostPoint;
          pattern = i;
        }
      }

      return pattern;
    };

    var setupTimingPattern = function() {

      for (var r = 8; r < _moduleCount - 8; r += 1) {
        if (_modules[r][6] != null) {
          continue;
        }
        _modules[r][6] = (r % 2 == 0);
      }

      for (var c = 8; c < _moduleCount - 8; c += 1) {
        if (_modules[6][c] != null) {
          continue;
        }
        _modules[6][c] = (c % 2 == 0);
      }
    };

    var setupPositionAdjustPattern = function() {

      var pos = QRUtil.getPatternPosition(_typeNumber);

      for (var i = 0; i < pos.length; i += 1) {

        for (var j = 0; j < pos.length; j += 1) {

          var row = pos[i];
          var col = pos[j];

          if (_modules[row][col] != null) {
            continue;
          }

          for (var r = -2; r <= 2; r += 1) {

            for (var c = -2; c <= 2; c += 1) {

              if (r == -2 || r == 2 || c == -2 || c == 2
                  || (r == 0 && c == 0) ) {
                _modules[row + r][col + c] = true;
              } else {
                _modules[row + r][col + c] = false;
              }
            }
          }
        }
      }
    };

    var setupTypeNumber = function(test) {

      var bits = QRUtil.getBCHTypeNumber(_typeNumber);

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[Math.floor(i / 3)][i % 3 + _moduleCount - 8 - 3] = mod;
      }

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[i % 3 + _moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
      }
    };

    var setupTypeInfo = function(test, maskPattern) {

      var data = (_errorCorrectionLevel << 3) | maskPattern;
      var bits = QRUtil.getBCHTypeInfo(data);

      // vertical
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 6) {
          _modules[i][8] = mod;
        } else if (i < 8) {
          _modules[i + 1][8] = mod;
        } else {
          _modules[_moduleCount - 15 + i][8] = mod;
        }
      }

      // horizontal
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 8) {
          _modules[8][_moduleCount - i - 1] = mod;
        } else if (i < 9) {
          _modules[8][15 - i - 1 + 1] = mod;
        } else {
          _modules[8][15 - i - 1] = mod;
        }
      }

      // fixed module
      _modules[_moduleCount - 8][8] = (!test);
    };

    var mapData = function(data, maskPattern) {

      var inc = -1;
      var row = _moduleCount - 1;
      var bitIndex = 7;
      var byteIndex = 0;
      var maskFunc = QRUtil.getMaskFunction(maskPattern);

      for (var col = _moduleCount - 1; col > 0; col -= 2) {

        if (col == 6) col -= 1;

        while (true) {

          for (var c = 0; c < 2; c += 1) {

            if (_modules[row][col - c] == null) {

              var dark = false;

              if (byteIndex < data.length) {
                dark = ( ( (data[byteIndex] >>> bitIndex) & 1) == 1);
              }

              var mask = maskFunc(row, col - c);

              if (mask) {
                dark = !dark;
              }

              _modules[row][col - c] = dark;
              bitIndex -= 1;

              if (bitIndex == -1) {
                byteIndex += 1;
                bitIndex = 7;
              }
            }
          }

          row += inc;

          if (row < 0 || _moduleCount <= row) {
            row -= inc;
            inc = -inc;
            break;
          }
        }
      }
    };

    var createBytes = function(buffer, rsBlocks) {

      var offset = 0;

      var maxDcCount = 0;
      var maxEcCount = 0;

      var dcdata = new Array(rsBlocks.length);
      var ecdata = new Array(rsBlocks.length);

      for (var r = 0; r < rsBlocks.length; r += 1) {

        var dcCount = rsBlocks[r].dataCount;
        var ecCount = rsBlocks[r].totalCount - dcCount;

        maxDcCount = Math.max(maxDcCount, dcCount);
        maxEcCount = Math.max(maxEcCount, ecCount);

        dcdata[r] = new Array(dcCount);

        for (var i = 0; i < dcdata[r].length; i += 1) {
          dcdata[r][i] = 0xff & buffer.getBuffer()[i + offset];
        }
        offset += dcCount;

        var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
        var rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);

        var modPoly = rawPoly.mod(rsPoly);
        ecdata[r] = new Array(rsPoly.getLength() - 1);
        for (var i = 0; i < ecdata[r].length; i += 1) {
          var modIndex = i + modPoly.getLength() - ecdata[r].length;
          ecdata[r][i] = (modIndex >= 0)? modPoly.getAt(modIndex) : 0;
        }
      }

      var totalCodeCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalCodeCount += rsBlocks[i].totalCount;
      }

      var data = new Array(totalCodeCount);
      var index = 0;

      for (var i = 0; i < maxDcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < dcdata[r].length) {
            data[index] = dcdata[r][i];
            index += 1;
          }
        }
      }

      for (var i = 0; i < maxEcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < ecdata[r].length) {
            data[index] = ecdata[r][i];
            index += 1;
          }
        }
      }

      return data;
    };

    var createData = function(typeNumber, errorCorrectionLevel, dataList) {

      var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectionLevel);

      var buffer = qrBitBuffer();

      for (var i = 0; i < dataList.length; i += 1) {
        var data = dataList[i];
        buffer.put(data.getMode(), 4);
        buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
        data.write(buffer);
      }

      // calc num max data.
      var totalDataCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalDataCount += rsBlocks[i].dataCount;
      }

      if (buffer.getLengthInBits() > totalDataCount * 8) {
        throw 'code length overflow. ('
          + buffer.getLengthInBits()
          + '>'
          + totalDataCount * 8
          + ')';
      }

      // end code
      if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
        buffer.put(0, 4);
      }

      // padding
      while (buffer.getLengthInBits() % 8 != 0) {
        buffer.putBit(false);
      }

      // padding
      while (true) {

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD0, 8);

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD1, 8);
      }

      return createBytes(buffer, rsBlocks);
    };

    _this.addData = function(data, mode) {

      mode = mode || 'Byte';

      var newData = null;

      switch(mode) {
      case 'Numeric' :
        newData = qrNumber(data);
        break;
      case 'Alphanumeric' :
        newData = qrAlphaNum(data);
        break;
      case 'Byte' :
        newData = qr8BitByte(data);
        break;
      case 'Kanji' :
        newData = qrKanji(data);
        break;
      default :
        throw 'mode:' + mode;
      }

      _dataList.push(newData);
      _dataCache = null;
    };

    _this.isDark = function(row, col) {
      if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
        throw row + ',' + col;
      }
      return _modules[row][col];
    };

    _this.getModuleCount = function() {
      return _moduleCount;
    };

    _this.make = function() {
      if (_typeNumber < 1) {
        var typeNumber = 1;

        for (; typeNumber < 40; typeNumber++) {
          var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, _errorCorrectionLevel);
          var buffer = qrBitBuffer();

          for (var i = 0; i < _dataList.length; i++) {
            var data = _dataList[i];
            buffer.put(data.getMode(), 4);
            buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
            data.write(buffer);
          }

          var totalDataCount = 0;
          for (var i = 0; i < rsBlocks.length; i++) {
            totalDataCount += rsBlocks[i].dataCount;
          }

          if (buffer.getLengthInBits() <= totalDataCount * 8) {
            break;
          }
        }

        _typeNumber = typeNumber;
      }

      makeImpl(false, getBestMaskPattern() );
    };

    _this.createTableTag = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var qrHtml = '';

      qrHtml += '<table style="';
      qrHtml += ' border-width: 0px; border-style: none;';
      qrHtml += ' border-collapse: collapse;';
      qrHtml += ' padding: 0px; margin: ' + margin + 'px;';
      qrHtml += '">';
      qrHtml += '<tbody>';

      for (var r = 0; r < _this.getModuleCount(); r += 1) {

        qrHtml += '<tr>';

        for (var c = 0; c < _this.getModuleCount(); c += 1) {
          qrHtml += '<td style="';
          qrHtml += ' border-width: 0px; border-style: none;';
          qrHtml += ' border-collapse: collapse;';
          qrHtml += ' padding: 0px; margin: 0px;';
          qrHtml += ' width: ' + cellSize + 'px;';
          qrHtml += ' height: ' + cellSize + 'px;';
          qrHtml += ' background-color: ';
          qrHtml += _this.isDark(r, c)? '#000000' : '#ffffff';
          qrHtml += ';';
          qrHtml += '"/>';
        }

        qrHtml += '</tr>';
      }

      qrHtml += '</tbody>';
      qrHtml += '</table>';

      return qrHtml;
    };

    _this.createSvgTag = function(cellSize, margin, alt, title) {

      var opts = {};
      if (typeof arguments[0] == 'object') {
        // Called by options.
        opts = arguments[0];
        // overwrite cellSize and margin.
        cellSize = opts.cellSize;
        margin = opts.margin;
        alt = opts.alt;
        title = opts.title;
      }

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      // Compose alt property surrogate
      alt = (typeof alt === 'string') ? {text: alt} : alt || {};
      alt.text = alt.text || null;
      alt.id = (alt.text) ? alt.id || 'qrcode-description' : null;

      // Compose title property surrogate
      title = (typeof title === 'string') ? {text: title} : title || {};
      title.text = title.text || null;
      title.id = (title.text) ? title.id || 'qrcode-title' : null;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var c, mc, r, mr, qrSvg='', rect;

      rect = 'l' + cellSize + ',0 0,' + cellSize +
        ' -' + cellSize + ',0 0,-' + cellSize + 'z ';

      qrSvg += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"';
      qrSvg += !opts.scalable ? ' width="' + size + 'px" height="' + size + 'px"' : '';
      qrSvg += ' viewBox="0 0 ' + size + ' ' + size + '" ';
      qrSvg += ' preserveAspectRatio="xMinYMin meet"';
      qrSvg += (title.text || alt.text) ? ' role="img" aria-labelledby="' +
          escapeXml([title.id, alt.id].join(' ').trim() ) + '"' : '';
      qrSvg += '>';
      qrSvg += (title.text) ? '<title id="' + escapeXml(title.id) + '">' +
          escapeXml(title.text) + '</title>' : '';
      qrSvg += (alt.text) ? '<description id="' + escapeXml(alt.id) + '">' +
          escapeXml(alt.text) + '</description>' : '';
      qrSvg += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>';
      qrSvg += '<path d="';

      for (r = 0; r < _this.getModuleCount(); r += 1) {
        mr = r * cellSize + margin;
        for (c = 0; c < _this.getModuleCount(); c += 1) {
          if (_this.isDark(r, c) ) {
            mc = c*cellSize+margin;
            qrSvg += 'M' + mc + ',' + mr + rect;
          }
        }
      }

      qrSvg += '" stroke="transparent" fill="black"/>';
      qrSvg += '</svg>';

      return qrSvg;
    };

    _this.createDataURL = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      return createDataURL(size, size, function(x, y) {
        if (min <= x && x < max && min <= y && y < max) {
          var c = Math.floor( (x - min) / cellSize);
          var r = Math.floor( (y - min) / cellSize);
          return _this.isDark(r, c)? 0 : 1;
        } else {
          return 1;
        }
      } );
    };

    _this.createImgTag = function(cellSize, margin, alt) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;

      var img = '';
      img += '<img';
      img += '\u0020src="';
      img += _this.createDataURL(cellSize, margin);
      img += '"';
      img += '\u0020width="';
      img += size;
      img += '"';
      img += '\u0020height="';
      img += size;
      img += '"';
      if (alt) {
        img += '\u0020alt="';
        img += escapeXml(alt);
        img += '"';
      }
      img += '/>';

      return img;
    };

    var escapeXml = function(s) {
      var escaped = '';
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charAt(i);
        switch(c) {
        case '<': escaped += '&lt;'; break;
        case '>': escaped += '&gt;'; break;
        case '&': escaped += '&amp;'; break;
        case '"': escaped += '&quot;'; break;
        default : escaped += c; break;
        }
      }
      return escaped;
    };

    var _createHalfASCII = function(margin) {
      var cellSize = 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r1, r2, p;

      var blocks = {
        '██': '█',
        '█ ': '▀',
        ' █': '▄',
        '  ': ' '
      };

      var blocksLastLineNoMargin = {
        '██': '▀',
        '█ ': '▀',
        ' █': ' ',
        '  ': ' '
      };

      var ascii = '';
      for (y = 0; y < size; y += 2) {
        r1 = Math.floor((y - min) / cellSize);
        r2 = Math.floor((y + 1 - min) / cellSize);
        for (x = 0; x < size; x += 1) {
          p = '█';

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r1, Math.floor((x - min) / cellSize))) {
            p = ' ';
          }

          if (min <= x && x < max && min <= y+1 && y+1 < max && _this.isDark(r2, Math.floor((x - min) / cellSize))) {
            p += ' ';
          }
          else {
            p += '█';
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          ascii += (margin < 1 && y+1 >= max) ? blocksLastLineNoMargin[p] : blocks[p];
        }

        ascii += '\n';
      }

      if (size % 2 && margin > 0) {
        return ascii.substring(0, ascii.length - size - 1) + Array(size+1).join('▀');
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.createASCII = function(cellSize, margin) {
      cellSize = cellSize || 1;

      if (cellSize < 2) {
        return _createHalfASCII(margin);
      }

      cellSize -= 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r, p;

      var white = Array(cellSize+1).join('██');
      var black = Array(cellSize+1).join('  ');

      var ascii = '';
      var line = '';
      for (y = 0; y < size; y += 1) {
        r = Math.floor( (y - min) / cellSize);
        line = '';
        for (x = 0; x < size; x += 1) {
          p = 1;

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r, Math.floor((x - min) / cellSize))) {
            p = 0;
          }

          // Output 2 characters per pixel, to create full square. 1 character per pixels gives only half width of square.
          line += p ? white : black;
        }

        for (r = 0; r < cellSize; r += 1) {
          ascii += line + '\n';
        }
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.renderTo2dContext = function(context, cellSize) {
      cellSize = cellSize || 2;
      var length = _this.getModuleCount();
      for (var row = 0; row < length; row++) {
        for (var col = 0; col < length; col++) {
          context.fillStyle = _this.isDark(row, col) ? 'black' : 'white';
          context.fillRect(row * cellSize, col * cellSize, cellSize, cellSize);
        }
      }
    }

    return _this;
  };

  //---------------------------------------------------------------------
  // qrcode.stringToBytes
  //---------------------------------------------------------------------

  qrcode.stringToBytesFuncs = {
    'default' : function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        bytes.push(c & 0xff);
      }
      return bytes;
    }
  };

  qrcode.stringToBytes = qrcode.stringToBytesFuncs['default'];

  //---------------------------------------------------------------------
  // qrcode.createStringToBytes
  //---------------------------------------------------------------------

  /**
   * @param unicodeData base64 string of byte array.
   * [16bit Unicode],[16bit Bytes], ...
   * @param numChars
   */
  qrcode.createStringToBytes = function(unicodeData, numChars) {

    // create conversion map.

    var unicodeMap = function() {

      var bin = base64DecodeInputStream(unicodeData);
      var read = function() {
        var b = bin.read();
        if (b == -1) throw 'eof';
        return b;
      };

      var count = 0;
      var unicodeMap = {};
      while (true) {
        var b0 = bin.read();
        if (b0 == -1) break;
        var b1 = read();
        var b2 = read();
        var b3 = read();
        var k = String.fromCharCode( (b0 << 8) | b1);
        var v = (b2 << 8) | b3;
        unicodeMap[k] = v;
        count += 1;
      }
      if (count != numChars) {
        throw count + ' != ' + numChars;
      }

      return unicodeMap;
    }();

    var unknownChar = '?'.charCodeAt(0);

    return function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        if (c < 128) {
          bytes.push(c);
        } else {
          var b = unicodeMap[s.charAt(i)];
          if (typeof b == 'number') {
            if ( (b & 0xff) == b) {
              // 1byte
              bytes.push(b);
            } else {
              // 2bytes
              bytes.push(b >>> 8);
              bytes.push(b & 0xff);
            }
          } else {
            bytes.push(unknownChar);
          }
        }
      }
      return bytes;
    };
  };

  //---------------------------------------------------------------------
  // QRMode
  //---------------------------------------------------------------------

  var QRMode = {
    MODE_NUMBER :    1 << 0,
    MODE_ALPHA_NUM : 1 << 1,
    MODE_8BIT_BYTE : 1 << 2,
    MODE_KANJI :     1 << 3
  };

  //---------------------------------------------------------------------
  // QRErrorCorrectionLevel
  //---------------------------------------------------------------------

  var QRErrorCorrectionLevel = {
    L : 1,
    M : 0,
    Q : 3,
    H : 2
  };

  //---------------------------------------------------------------------
  // QRMaskPattern
  //---------------------------------------------------------------------

  var QRMaskPattern = {
    PATTERN000 : 0,
    PATTERN001 : 1,
    PATTERN010 : 2,
    PATTERN011 : 3,
    PATTERN100 : 4,
    PATTERN101 : 5,
    PATTERN110 : 6,
    PATTERN111 : 7
  };

  //---------------------------------------------------------------------
  // QRUtil
  //---------------------------------------------------------------------

  var QRUtil = function() {

    var PATTERN_POSITION_TABLE = [
      [],
      [6, 18],
      [6, 22],
      [6, 26],
      [6, 30],
      [6, 34],
      [6, 22, 38],
      [6, 24, 42],
      [6, 26, 46],
      [6, 28, 50],
      [6, 30, 54],
      [6, 32, 58],
      [6, 34, 62],
      [6, 26, 46, 66],
      [6, 26, 48, 70],
      [6, 26, 50, 74],
      [6, 30, 54, 78],
      [6, 30, 56, 82],
      [6, 30, 58, 86],
      [6, 34, 62, 90],
      [6, 28, 50, 72, 94],
      [6, 26, 50, 74, 98],
      [6, 30, 54, 78, 102],
      [6, 28, 54, 80, 106],
      [6, 32, 58, 84, 110],
      [6, 30, 58, 86, 114],
      [6, 34, 62, 90, 118],
      [6, 26, 50, 74, 98, 122],
      [6, 30, 54, 78, 102, 126],
      [6, 26, 52, 78, 104, 130],
      [6, 30, 56, 82, 108, 134],
      [6, 34, 60, 86, 112, 138],
      [6, 30, 58, 86, 114, 142],
      [6, 34, 62, 90, 118, 146],
      [6, 30, 54, 78, 102, 126, 150],
      [6, 24, 50, 76, 102, 128, 154],
      [6, 28, 54, 80, 106, 132, 158],
      [6, 32, 58, 84, 110, 136, 162],
      [6, 26, 54, 82, 110, 138, 166],
      [6, 30, 58, 86, 114, 142, 170]
    ];
    var G15 = (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0);
    var G18 = (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0);
    var G15_MASK = (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1);

    var _this = {};

    var getBCHDigit = function(data) {
      var digit = 0;
      while (data != 0) {
        digit += 1;
        data >>>= 1;
      }
      return digit;
    };

    _this.getBCHTypeInfo = function(data) {
      var d = data << 10;
      while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
        d ^= (G15 << (getBCHDigit(d) - getBCHDigit(G15) ) );
      }
      return ( (data << 10) | d) ^ G15_MASK;
    };

    _this.getBCHTypeNumber = function(data) {
      var d = data << 12;
      while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
        d ^= (G18 << (getBCHDigit(d) - getBCHDigit(G18) ) );
      }
      return (data << 12) | d;
    };

    _this.getPatternPosition = function(typeNumber) {
      return PATTERN_POSITION_TABLE[typeNumber - 1];
    };

    _this.getMaskFunction = function(maskPattern) {

      switch (maskPattern) {

      case QRMaskPattern.PATTERN000 :
        return function(i, j) { return (i + j) % 2 == 0; };
      case QRMaskPattern.PATTERN001 :
        return function(i, j) { return i % 2 == 0; };
      case QRMaskPattern.PATTERN010 :
        return function(i, j) { return j % 3 == 0; };
      case QRMaskPattern.PATTERN011 :
        return function(i, j) { return (i + j) % 3 == 0; };
      case QRMaskPattern.PATTERN100 :
        return function(i, j) { return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 == 0; };
      case QRMaskPattern.PATTERN101 :
        return function(i, j) { return (i * j) % 2 + (i * j) % 3 == 0; };
      case QRMaskPattern.PATTERN110 :
        return function(i, j) { return ( (i * j) % 2 + (i * j) % 3) % 2 == 0; };
      case QRMaskPattern.PATTERN111 :
        return function(i, j) { return ( (i * j) % 3 + (i + j) % 2) % 2 == 0; };

      default :
        throw 'bad maskPattern:' + maskPattern;
      }
    };

    _this.getErrorCorrectPolynomial = function(errorCorrectLength) {
      var a = qrPolynomial([1], 0);
      for (var i = 0; i < errorCorrectLength; i += 1) {
        a = a.multiply(qrPolynomial([1, QRMath.gexp(i)], 0) );
      }
      return a;
    };

    _this.getLengthInBits = function(mode, type) {

      if (1 <= type && type < 10) {

        // 1 - 9

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 10;
        case QRMode.MODE_ALPHA_NUM : return 9;
        case QRMode.MODE_8BIT_BYTE : return 8;
        case QRMode.MODE_KANJI     : return 8;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 27) {

        // 10 - 26

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 12;
        case QRMode.MODE_ALPHA_NUM : return 11;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 10;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 41) {

        // 27 - 40

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 14;
        case QRMode.MODE_ALPHA_NUM : return 13;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 12;
        default :
          throw 'mode:' + mode;
        }

      } else {
        throw 'type:' + type;
      }
    };

    _this.getLostPoint = function(qrcode) {

      var moduleCount = qrcode.getModuleCount();

      var lostPoint = 0;

      // LEVEL1

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount; col += 1) {

          var sameCount = 0;
          var dark = qrcode.isDark(row, col);

          for (var r = -1; r <= 1; r += 1) {

            if (row + r < 0 || moduleCount <= row + r) {
              continue;
            }

            for (var c = -1; c <= 1; c += 1) {

              if (col + c < 0 || moduleCount <= col + c) {
                continue;
              }

              if (r == 0 && c == 0) {
                continue;
              }

              if (dark == qrcode.isDark(row + r, col + c) ) {
                sameCount += 1;
              }
            }
          }

          if (sameCount > 5) {
            lostPoint += (3 + sameCount - 5);
          }
        }
      };

      // LEVEL2

      for (var row = 0; row < moduleCount - 1; row += 1) {
        for (var col = 0; col < moduleCount - 1; col += 1) {
          var count = 0;
          if (qrcode.isDark(row, col) ) count += 1;
          if (qrcode.isDark(row + 1, col) ) count += 1;
          if (qrcode.isDark(row, col + 1) ) count += 1;
          if (qrcode.isDark(row + 1, col + 1) ) count += 1;
          if (count == 0 || count == 4) {
            lostPoint += 3;
          }
        }
      }

      // LEVEL3

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount - 6; col += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row, col + 1)
              &&  qrcode.isDark(row, col + 2)
              &&  qrcode.isDark(row, col + 3)
              &&  qrcode.isDark(row, col + 4)
              && !qrcode.isDark(row, col + 5)
              &&  qrcode.isDark(row, col + 6) ) {
            lostPoint += 40;
          }
        }
      }

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount - 6; row += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row + 1, col)
              &&  qrcode.isDark(row + 2, col)
              &&  qrcode.isDark(row + 3, col)
              &&  qrcode.isDark(row + 4, col)
              && !qrcode.isDark(row + 5, col)
              &&  qrcode.isDark(row + 6, col) ) {
            lostPoint += 40;
          }
        }
      }

      // LEVEL4

      var darkCount = 0;

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount; row += 1) {
          if (qrcode.isDark(row, col) ) {
            darkCount += 1;
          }
        }
      }

      var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
      lostPoint += ratio * 10;

      return lostPoint;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // QRMath
  //---------------------------------------------------------------------

  var QRMath = function() {

    var EXP_TABLE = new Array(256);
    var LOG_TABLE = new Array(256);

    // initialize tables
    for (var i = 0; i < 8; i += 1) {
      EXP_TABLE[i] = 1 << i;
    }
    for (var i = 8; i < 256; i += 1) {
      EXP_TABLE[i] = EXP_TABLE[i - 4]
        ^ EXP_TABLE[i - 5]
        ^ EXP_TABLE[i - 6]
        ^ EXP_TABLE[i - 8];
    }
    for (var i = 0; i < 255; i += 1) {
      LOG_TABLE[EXP_TABLE[i] ] = i;
    }

    var _this = {};

    _this.glog = function(n) {

      if (n < 1) {
        throw 'glog(' + n + ')';
      }

      return LOG_TABLE[n];
    };

    _this.gexp = function(n) {

      while (n < 0) {
        n += 255;
      }

      while (n >= 256) {
        n -= 255;
      }

      return EXP_TABLE[n];
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrPolynomial
  //---------------------------------------------------------------------

  function qrPolynomial(num, shift) {

    if (typeof num.length == 'undefined') {
      throw num.length + '/' + shift;
    }

    var _num = function() {
      var offset = 0;
      while (offset < num.length && num[offset] == 0) {
        offset += 1;
      }
      var _num = new Array(num.length - offset + shift);
      for (var i = 0; i < num.length - offset; i += 1) {
        _num[i] = num[i + offset];
      }
      return _num;
    }();

    var _this = {};

    _this.getAt = function(index) {
      return _num[index];
    };

    _this.getLength = function() {
      return _num.length;
    };

    _this.multiply = function(e) {

      var num = new Array(_this.getLength() + e.getLength() - 1);

      for (var i = 0; i < _this.getLength(); i += 1) {
        for (var j = 0; j < e.getLength(); j += 1) {
          num[i + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i) ) + QRMath.glog(e.getAt(j) ) );
        }
      }

      return qrPolynomial(num, 0);
    };

    _this.mod = function(e) {

      if (_this.getLength() - e.getLength() < 0) {
        return _this;
      }

      var ratio = QRMath.glog(_this.getAt(0) ) - QRMath.glog(e.getAt(0) );

      var num = new Array(_this.getLength() );
      for (var i = 0; i < _this.getLength(); i += 1) {
        num[i] = _this.getAt(i);
      }

      for (var i = 0; i < e.getLength(); i += 1) {
        num[i] ^= QRMath.gexp(QRMath.glog(e.getAt(i) ) + ratio);
      }

      // recursive call
      return qrPolynomial(num, 0).mod(e);
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // QRRSBlock
  //---------------------------------------------------------------------

  var QRRSBlock = function() {

    var RS_BLOCK_TABLE = [

      // L
      // M
      // Q
      // H

      // 1
      [1, 26, 19],
      [1, 26, 16],
      [1, 26, 13],
      [1, 26, 9],

      // 2
      [1, 44, 34],
      [1, 44, 28],
      [1, 44, 22],
      [1, 44, 16],

      // 3
      [1, 70, 55],
      [1, 70, 44],
      [2, 35, 17],
      [2, 35, 13],

      // 4
      [1, 100, 80],
      [2, 50, 32],
      [2, 50, 24],
      [4, 25, 9],

      // 5
      [1, 134, 108],
      [2, 67, 43],
      [2, 33, 15, 2, 34, 16],
      [2, 33, 11, 2, 34, 12],

      // 6
      [2, 86, 68],
      [4, 43, 27],
      [4, 43, 19],
      [4, 43, 15],

      // 7
      [2, 98, 78],
      [4, 49, 31],
      [2, 32, 14, 4, 33, 15],
      [4, 39, 13, 1, 40, 14],

      // 8
      [2, 121, 97],
      [2, 60, 38, 2, 61, 39],
      [4, 40, 18, 2, 41, 19],
      [4, 40, 14, 2, 41, 15],

      // 9
      [2, 146, 116],
      [3, 58, 36, 2, 59, 37],
      [4, 36, 16, 4, 37, 17],
      [4, 36, 12, 4, 37, 13],

      // 10
      [2, 86, 68, 2, 87, 69],
      [4, 69, 43, 1, 70, 44],
      [6, 43, 19, 2, 44, 20],
      [6, 43, 15, 2, 44, 16],

      // 11
      [4, 101, 81],
      [1, 80, 50, 4, 81, 51],
      [4, 50, 22, 4, 51, 23],
      [3, 36, 12, 8, 37, 13],

      // 12
      [2, 116, 92, 2, 117, 93],
      [6, 58, 36, 2, 59, 37],
      [4, 46, 20, 6, 47, 21],
      [7, 42, 14, 4, 43, 15],

      // 13
      [4, 133, 107],
      [8, 59, 37, 1, 60, 38],
      [8, 44, 20, 4, 45, 21],
      [12, 33, 11, 4, 34, 12],

      // 14
      [3, 145, 115, 1, 146, 116],
      [4, 64, 40, 5, 65, 41],
      [11, 36, 16, 5, 37, 17],
      [11, 36, 12, 5, 37, 13],

      // 15
      [5, 109, 87, 1, 110, 88],
      [5, 65, 41, 5, 66, 42],
      [5, 54, 24, 7, 55, 25],
      [11, 36, 12, 7, 37, 13],

      // 16
      [5, 122, 98, 1, 123, 99],
      [7, 73, 45, 3, 74, 46],
      [15, 43, 19, 2, 44, 20],
      [3, 45, 15, 13, 46, 16],

      // 17
      [1, 135, 107, 5, 136, 108],
      [10, 74, 46, 1, 75, 47],
      [1, 50, 22, 15, 51, 23],
      [2, 42, 14, 17, 43, 15],

      // 18
      [5, 150, 120, 1, 151, 121],
      [9, 69, 43, 4, 70, 44],
      [17, 50, 22, 1, 51, 23],
      [2, 42, 14, 19, 43, 15],

      // 19
      [3, 141, 113, 4, 142, 114],
      [3, 70, 44, 11, 71, 45],
      [17, 47, 21, 4, 48, 22],
      [9, 39, 13, 16, 40, 14],

      // 20
      [3, 135, 107, 5, 136, 108],
      [3, 67, 41, 13, 68, 42],
      [15, 54, 24, 5, 55, 25],
      [15, 43, 15, 10, 44, 16],

      // 21
      [4, 144, 116, 4, 145, 117],
      [17, 68, 42],
      [17, 50, 22, 6, 51, 23],
      [19, 46, 16, 6, 47, 17],

      // 22
      [2, 139, 111, 7, 140, 112],
      [17, 74, 46],
      [7, 54, 24, 16, 55, 25],
      [34, 37, 13],

      // 23
      [4, 151, 121, 5, 152, 122],
      [4, 75, 47, 14, 76, 48],
      [11, 54, 24, 14, 55, 25],
      [16, 45, 15, 14, 46, 16],

      // 24
      [6, 147, 117, 4, 148, 118],
      [6, 73, 45, 14, 74, 46],
      [11, 54, 24, 16, 55, 25],
      [30, 46, 16, 2, 47, 17],

      // 25
      [8, 132, 106, 4, 133, 107],
      [8, 75, 47, 13, 76, 48],
      [7, 54, 24, 22, 55, 25],
      [22, 45, 15, 13, 46, 16],

      // 26
      [10, 142, 114, 2, 143, 115],
      [19, 74, 46, 4, 75, 47],
      [28, 50, 22, 6, 51, 23],
      [33, 46, 16, 4, 47, 17],

      // 27
      [8, 152, 122, 4, 153, 123],
      [22, 73, 45, 3, 74, 46],
      [8, 53, 23, 26, 54, 24],
      [12, 45, 15, 28, 46, 16],

      // 28
      [3, 147, 117, 10, 148, 118],
      [3, 73, 45, 23, 74, 46],
      [4, 54, 24, 31, 55, 25],
      [11, 45, 15, 31, 46, 16],

      // 29
      [7, 146, 116, 7, 147, 117],
      [21, 73, 45, 7, 74, 46],
      [1, 53, 23, 37, 54, 24],
      [19, 45, 15, 26, 46, 16],

      // 30
      [5, 145, 115, 10, 146, 116],
      [19, 75, 47, 10, 76, 48],
      [15, 54, 24, 25, 55, 25],
      [23, 45, 15, 25, 46, 16],

      // 31
      [13, 145, 115, 3, 146, 116],
      [2, 74, 46, 29, 75, 47],
      [42, 54, 24, 1, 55, 25],
      [23, 45, 15, 28, 46, 16],

      // 32
      [17, 145, 115],
      [10, 74, 46, 23, 75, 47],
      [10, 54, 24, 35, 55, 25],
      [19, 45, 15, 35, 46, 16],

      // 33
      [17, 145, 115, 1, 146, 116],
      [14, 74, 46, 21, 75, 47],
      [29, 54, 24, 19, 55, 25],
      [11, 45, 15, 46, 46, 16],

      // 34
      [13, 145, 115, 6, 146, 116],
      [14, 74, 46, 23, 75, 47],
      [44, 54, 24, 7, 55, 25],
      [59, 46, 16, 1, 47, 17],

      // 35
      [12, 151, 121, 7, 152, 122],
      [12, 75, 47, 26, 76, 48],
      [39, 54, 24, 14, 55, 25],
      [22, 45, 15, 41, 46, 16],

      // 36
      [6, 151, 121, 14, 152, 122],
      [6, 75, 47, 34, 76, 48],
      [46, 54, 24, 10, 55, 25],
      [2, 45, 15, 64, 46, 16],

      // 37
      [17, 152, 122, 4, 153, 123],
      [29, 74, 46, 14, 75, 47],
      [49, 54, 24, 10, 55, 25],
      [24, 45, 15, 46, 46, 16],

      // 38
      [4, 152, 122, 18, 153, 123],
      [13, 74, 46, 32, 75, 47],
      [48, 54, 24, 14, 55, 25],
      [42, 45, 15, 32, 46, 16],

      // 39
      [20, 147, 117, 4, 148, 118],
      [40, 75, 47, 7, 76, 48],
      [43, 54, 24, 22, 55, 25],
      [10, 45, 15, 67, 46, 16],

      // 40
      [19, 148, 118, 6, 149, 119],
      [18, 75, 47, 31, 76, 48],
      [34, 54, 24, 34, 55, 25],
      [20, 45, 15, 61, 46, 16]
    ];

    var qrRSBlock = function(totalCount, dataCount) {
      var _this = {};
      _this.totalCount = totalCount;
      _this.dataCount = dataCount;
      return _this;
    };

    var _this = {};

    var getRsBlockTable = function(typeNumber, errorCorrectionLevel) {

      switch(errorCorrectionLevel) {
      case QRErrorCorrectionLevel.L :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
      case QRErrorCorrectionLevel.M :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
      case QRErrorCorrectionLevel.Q :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
      case QRErrorCorrectionLevel.H :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
      default :
        return undefined;
      }
    };

    _this.getRSBlocks = function(typeNumber, errorCorrectionLevel) {

      var rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);

      if (typeof rsBlock == 'undefined') {
        throw 'bad rs block @ typeNumber:' + typeNumber +
            '/errorCorrectionLevel:' + errorCorrectionLevel;
      }

      var length = rsBlock.length / 3;

      var list = [];

      for (var i = 0; i < length; i += 1) {

        var count = rsBlock[i * 3 + 0];
        var totalCount = rsBlock[i * 3 + 1];
        var dataCount = rsBlock[i * 3 + 2];

        for (var j = 0; j < count; j += 1) {
          list.push(qrRSBlock(totalCount, dataCount) );
        }
      }

      return list;
    };

    return _this;
  }();

  //---------------------------------------------------------------------
  // qrBitBuffer
  //---------------------------------------------------------------------

  var qrBitBuffer = function() {

    var _buffer = [];
    var _length = 0;

    var _this = {};

    _this.getBuffer = function() {
      return _buffer;
    };

    _this.getAt = function(index) {
      var bufIndex = Math.floor(index / 8);
      return ( (_buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
    };

    _this.put = function(num, length) {
      for (var i = 0; i < length; i += 1) {
        _this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
      }
    };

    _this.getLengthInBits = function() {
      return _length;
    };

    _this.putBit = function(bit) {

      var bufIndex = Math.floor(_length / 8);
      if (_buffer.length <= bufIndex) {
        _buffer.push(0);
      }

      if (bit) {
        _buffer[bufIndex] |= (0x80 >>> (_length % 8) );
      }

      _length += 1;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrNumber
  //---------------------------------------------------------------------

  var qrNumber = function(data) {

    var _mode = QRMode.MODE_NUMBER;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var data = _data;

      var i = 0;

      while (i + 2 < data.length) {
        buffer.put(strToNum(data.substring(i, i + 3) ), 10);
        i += 3;
      }

      if (i < data.length) {
        if (data.length - i == 1) {
          buffer.put(strToNum(data.substring(i, i + 1) ), 4);
        } else if (data.length - i == 2) {
          buffer.put(strToNum(data.substring(i, i + 2) ), 7);
        }
      }
    };

    var strToNum = function(s) {
      var num = 0;
      for (var i = 0; i < s.length; i += 1) {
        num = num * 10 + chatToNum(s.charAt(i) );
      }
      return num;
    };

    var chatToNum = function(c) {
      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      }
      throw 'illegal char :' + c;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrAlphaNum
  //---------------------------------------------------------------------

  var qrAlphaNum = function(data) {

    var _mode = QRMode.MODE_ALPHA_NUM;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var s = _data;

      var i = 0;

      while (i + 1 < s.length) {
        buffer.put(
          getCode(s.charAt(i) ) * 45 +
          getCode(s.charAt(i + 1) ), 11);
        i += 2;
      }

      if (i < s.length) {
        buffer.put(getCode(s.charAt(i) ), 6);
      }
    };

    var getCode = function(c) {

      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      } else if ('A' <= c && c <= 'Z') {
        return c.charCodeAt(0) - 'A'.charCodeAt(0) + 10;
      } else {
        switch (c) {
        case ' ' : return 36;
        case '$' : return 37;
        case '%' : return 38;
        case '*' : return 39;
        case '+' : return 40;
        case '-' : return 41;
        case '.' : return 42;
        case '/' : return 43;
        case ':' : return 44;
        default :
          throw 'illegal char :' + c;
        }
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qr8BitByte
  //---------------------------------------------------------------------

  var qr8BitByte = function(data) {

    var _mode = QRMode.MODE_8BIT_BYTE;
    var _data = data;
    var _bytes = qrcode.stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _bytes.length;
    };

    _this.write = function(buffer) {
      for (var i = 0; i < _bytes.length; i += 1) {
        buffer.put(_bytes[i], 8);
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // qrKanji
  //---------------------------------------------------------------------

  var qrKanji = function(data) {

    var _mode = QRMode.MODE_KANJI;
    var _data = data;

    var stringToBytes = qrcode.stringToBytesFuncs['SJIS'];
    if (!stringToBytes) {
      throw 'sjis not supported.';
    }
    !function(c, code) {
      // self test for sjis support.
      var test = stringToBytes(c);
      if (test.length != 2 || ( (test[0] << 8) | test[1]) != code) {
        throw 'sjis not supported.';
      }
    }('\u53cb', 0x9746);

    var _bytes = stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return ~~(_bytes.length / 2);
    };

    _this.write = function(buffer) {

      var data = _bytes;

      var i = 0;

      while (i + 1 < data.length) {

        var c = ( (0xff & data[i]) << 8) | (0xff & data[i + 1]);

        if (0x8140 <= c && c <= 0x9FFC) {
          c -= 0x8140;
        } else if (0xE040 <= c && c <= 0xEBBF) {
          c -= 0xC140;
        } else {
          throw 'illegal char at ' + (i + 1) + '/' + c;
        }

        c = ( (c >>> 8) & 0xff) * 0xC0 + (c & 0xff);

        buffer.put(c, 13);

        i += 2;
      }

      if (i < data.length) {
        throw 'illegal char at ' + (i + 1);
      }
    };

    return _this;
  };

  //=====================================================================
  // GIF Support etc.
  //

  //---------------------------------------------------------------------
  // byteArrayOutputStream
  //---------------------------------------------------------------------

  var byteArrayOutputStream = function() {

    var _bytes = [];

    var _this = {};

    _this.writeByte = function(b) {
      _bytes.push(b & 0xff);
    };

    _this.writeShort = function(i) {
      _this.writeByte(i);
      _this.writeByte(i >>> 8);
    };

    _this.writeBytes = function(b, off, len) {
      off = off || 0;
      len = len || b.length;
      for (var i = 0; i < len; i += 1) {
        _this.writeByte(b[i + off]);
      }
    };

    _this.writeString = function(s) {
      for (var i = 0; i < s.length; i += 1) {
        _this.writeByte(s.charCodeAt(i) );
      }
    };

    _this.toByteArray = function() {
      return _bytes;
    };

    _this.toString = function() {
      var s = '';
      s += '[';
      for (var i = 0; i < _bytes.length; i += 1) {
        if (i > 0) {
          s += ',';
        }
        s += _bytes[i];
      }
      s += ']';
      return s;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64EncodeOutputStream
  //---------------------------------------------------------------------

  var base64EncodeOutputStream = function() {

    var _buffer = 0;
    var _buflen = 0;
    var _length = 0;
    var _base64 = '';

    var _this = {};

    var writeEncoded = function(b) {
      _base64 += String.fromCharCode(encode(b & 0x3f) );
    };

    var encode = function(n) {
      if (n < 0) {
        // error.
      } else if (n < 26) {
        return 0x41 + n;
      } else if (n < 52) {
        return 0x61 + (n - 26);
      } else if (n < 62) {
        return 0x30 + (n - 52);
      } else if (n == 62) {
        return 0x2b;
      } else if (n == 63) {
        return 0x2f;
      }
      throw 'n:' + n;
    };

    _this.writeByte = function(n) {

      _buffer = (_buffer << 8) | (n & 0xff);
      _buflen += 8;
      _length += 1;

      while (_buflen >= 6) {
        writeEncoded(_buffer >>> (_buflen - 6) );
        _buflen -= 6;
      }
    };

    _this.flush = function() {

      if (_buflen > 0) {
        writeEncoded(_buffer << (6 - _buflen) );
        _buffer = 0;
        _buflen = 0;
      }

      if (_length % 3 != 0) {
        // padding
        var padlen = 3 - _length % 3;
        for (var i = 0; i < padlen; i += 1) {
          _base64 += '=';
        }
      }
    };

    _this.toString = function() {
      return _base64;
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // base64DecodeInputStream
  //---------------------------------------------------------------------

  var base64DecodeInputStream = function(str) {

    var _str = str;
    var _pos = 0;
    var _buffer = 0;
    var _buflen = 0;

    var _this = {};

    _this.read = function() {

      while (_buflen < 8) {

        if (_pos >= _str.length) {
          if (_buflen == 0) {
            return -1;
          }
          throw 'unexpected end of file./' + _buflen;
        }

        var c = _str.charAt(_pos);
        _pos += 1;

        if (c == '=') {
          _buflen = 0;
          return -1;
        } else if (c.match(/^\s$/) ) {
          // ignore if whitespace.
          continue;
        }

        _buffer = (_buffer << 6) | decode(c.charCodeAt(0) );
        _buflen += 6;
      }

      var n = (_buffer >>> (_buflen - 8) ) & 0xff;
      _buflen -= 8;
      return n;
    };

    var decode = function(c) {
      if (0x41 <= c && c <= 0x5a) {
        return c - 0x41;
      } else if (0x61 <= c && c <= 0x7a) {
        return c - 0x61 + 26;
      } else if (0x30 <= c && c <= 0x39) {
        return c - 0x30 + 52;
      } else if (c == 0x2b) {
        return 62;
      } else if (c == 0x2f) {
        return 63;
      } else {
        throw 'c:' + c;
      }
    };

    return _this;
  };

  //---------------------------------------------------------------------
  // gifImage (B/W)
  //---------------------------------------------------------------------

  var gifImage = function(width, height) {

    var _width = width;
    var _height = height;
    var _data = new Array(width * height);

    var _this = {};

    _this.setPixel = function(x, y, pixel) {
      _data[y * _width + x] = pixel;
    };

    _this.write = function(out) {

      //---------------------------------
      // GIF Signature

      out.writeString('GIF87a');

      //---------------------------------
      // Screen Descriptor

      out.writeShort(_width);
      out.writeShort(_height);

      out.writeByte(0x80); // 2bit
      out.writeByte(0);
      out.writeByte(0);

      //---------------------------------
      // Global Color Map

      // black
      out.writeByte(0x00);
      out.writeByte(0x00);
      out.writeByte(0x00);

      // white
      out.writeByte(0xff);
      out.writeByte(0xff);
      out.writeByte(0xff);

      //---------------------------------
      // Image Descriptor

      out.writeString(',');
      out.writeShort(0);
      out.writeShort(0);
      out.writeShort(_width);
      out.writeShort(_height);
      out.writeByte(0);

      //---------------------------------
      // Local Color Map

      //---------------------------------
      // Raster Data

      var lzwMinCodeSize = 2;
      var raster = getLZWRaster(lzwMinCodeSize);

      out.writeByte(lzwMinCodeSize);

      var offset = 0;

      while (raster.length - offset > 255) {
        out.writeByte(255);
        out.writeBytes(raster, offset, 255);
        offset += 255;
      }

      out.writeByte(raster.length - offset);
      out.writeBytes(raster, offset, raster.length - offset);
      out.writeByte(0x00);

      //---------------------------------
      // GIF Terminator
      out.writeString(';');
    };

    var bitOutputStream = function(out) {

      var _out = out;
      var _bitLength = 0;
      var _bitBuffer = 0;

      var _this = {};

      _this.write = function(data, length) {

        if ( (data >>> length) != 0) {
          throw 'length over';
        }

        while (_bitLength + length >= 8) {
          _out.writeByte(0xff & ( (data << _bitLength) | _bitBuffer) );
          length -= (8 - _bitLength);
          data >>>= (8 - _bitLength);
          _bitBuffer = 0;
          _bitLength = 0;
        }

        _bitBuffer = (data << _bitLength) | _bitBuffer;
        _bitLength = _bitLength + length;
      };

      _this.flush = function() {
        if (_bitLength > 0) {
          _out.writeByte(_bitBuffer);
        }
      };

      return _this;
    };

    var getLZWRaster = function(lzwMinCodeSize) {

      var clearCode = 1 << lzwMinCodeSize;
      var endCode = (1 << lzwMinCodeSize) + 1;
      var bitLength = lzwMinCodeSize + 1;

      // Setup LZWTable
      var table = lzwTable();

      for (var i = 0; i < clearCode; i += 1) {
        table.add(String.fromCharCode(i) );
      }
      table.add(String.fromCharCode(clearCode) );
      table.add(String.fromCharCode(endCode) );

      var byteOut = byteArrayOutputStream();
      var bitOut = bitOutputStream(byteOut);

      // clear code
      bitOut.write(clearCode, bitLength);

      var dataIndex = 0;

      var s = String.fromCharCode(_data[dataIndex]);
      dataIndex += 1;

      while (dataIndex < _data.length) {

        var c = String.fromCharCode(_data[dataIndex]);
        dataIndex += 1;

        if (table.contains(s + c) ) {

          s = s + c;

        } else {

          bitOut.write(table.indexOf(s), bitLength);

          if (table.size() < 0xfff) {

            if (table.size() == (1 << bitLength) ) {
              bitLength += 1;
            }

            table.add(s + c);
          }

          s = c;
        }
      }

      bitOut.write(table.indexOf(s), bitLength);

      // end code
      bitOut.write(endCode, bitLength);

      bitOut.flush();

      return byteOut.toByteArray();
    };

    var lzwTable = function() {

      var _map = {};
      var _size = 0;

      var _this = {};

      _this.add = function(key) {
        if (_this.contains(key) ) {
          throw 'dup key:' + key;
        }
        _map[key] = _size;
        _size += 1;
      };

      _this.size = function() {
        return _size;
      };

      _this.indexOf = function(key) {
        return _map[key];
      };

      _this.contains = function(key) {
        return typeof _map[key] != 'undefined';
      };

      return _this;
    };

    return _this;
  };

  var createDataURL = function(width, height, getPixel) {
    var gif = gifImage(width, height);
    for (var y = 0; y < height; y += 1) {
      for (var x = 0; x < width; x += 1) {
        gif.setPixel(x, y, getPixel(x, y) );
      }
    }

    var b = byteArrayOutputStream();
    gif.write(b);

    var base64 = base64EncodeOutputStream();
    var bytes = b.toByteArray();
    for (var i = 0; i < bytes.length; i += 1) {
      base64.writeByte(bytes[i]);
    }
    base64.flush();

    return 'data:image/gif;base64,' + base64;
  };

  //---------------------------------------------------------------------
  // returns qrcode function.

  return qrcode;
}();

// multibyte support
!function() {

  qrcode.stringToBytesFuncs['UTF-8'] = function(s) {
    // http://stackoverflow.com/questions/18729405/how-to-convert-utf8-string-to-byte-array
    function toUTF8Array(str) {
      var utf8 = [];
      for (var i=0; i < str.length; i++) {
        var charcode = str.charCodeAt(i);
        if (charcode < 0x80) utf8.push(charcode);
        else if (charcode < 0x800) {
          utf8.push(0xc0 | (charcode >> 6),
              0x80 | (charcode & 0x3f));
        }
        else if (charcode < 0xd800 || charcode >= 0xe000) {
          utf8.push(0xe0 | (charcode >> 12),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
        // surrogate pair
        else {
          i++;
          // UTF-16 encodes 0x10000-0x10FFFF by
          // subtracting 0x10000 and splitting the
          // 20 bits of 0x0-0xFFFFF into two halves
          charcode = 0x10000 + (((charcode & 0x3ff)<<10)
            | (str.charCodeAt(i) & 0x3ff));
          utf8.push(0xf0 | (charcode >>18),
              0x80 | ((charcode>>12) & 0x3f),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
      }
      return utf8;
    }
    return toUTF8Array(s);
  };

}();

(function (factory) {
  if (typeof define === 'function' && define.amd) {
      define([], factory);
  } else if (typeof exports === 'object') {
      module.exports = factory();
  }
}(function () {
    return qrcode;
}));

const {cards,skills,refs}=window.BB_STUDY;
const map=new Map(cards.map(c=>[c.id,c]));
const resourceId='bb-study-resource',titles=window.BB_SOURCE_TITLES||{};
const policy=window.BB_SOURCE_POLICY||{};
// Preserve private work exported before a source was held. It stays exportable under
// its own key and never becomes a general answer or a new source-study handoff.
for(const [key,rule] of Object.entries(policy)){
 if(!rule.eligible)map.set(resourceId+'@'+key,{...map.get(resourceId),sourceKey:key,reference:rule.title+' · '+key+' · Held'});
}
const slot=(id,key=new URLSearchParams(location.search).get('source'))=>id===resourceId&&key&&Object.hasOwn(titles,key)?id+'@'+key:id;
for(const [key,title] of Object.entries(titles)){
 const d=policy[key],special=!!d?.step;
 const reference=title+' · '+key+(special?' · '+d.use+' · '+d.condition:'');
 map.set(slot(resourceId,key),{...map.get(resourceId),sourceKey:key,reference});
}
function hrefFor(c){
 if(c.id!==resourceId)return '#'+c.id;
 return (c.sourceKey?'?source='+encodeURIComponent(c.sourceKey):'?')+'#'+resourceId;
}
const main=document.querySelector('main');
const $=s=>document.getElementById(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const distinct=a=>[...new Set(a)].sort((a,b)=>(''+a).localeCompare(''+b));
const opts=(a,x='')=>a.map(v=>'<option'+(String(x)===String(v)?' selected':'')+' value="'+esc(v)+'">'+esc(v)+'</option>').join('');
const fw=['Local course','Ontario','British Columbia','England','California','IB PYP','IB MYP','IB DP','CEFR','Other'];
const progress=['Plan','Working','Ready to show','Shown','Revision'];
const empty=()=>({sourceStep:'',response:'',practice:'',credit:'',status:'Plan',links:[]});
let notes={},goals=[],active='',focusOnRender=false;
const cacheKey='bb.account.study.drafts';
const account=()=>{try{return sessionStorage.getItem('bb.bound.who')||''}catch{return ''}};
const stamp=()=>{try{return localStorage.getItem('bb.privacy.v1')||''}catch{return ''}};
let privacy=stamp(),owner=account(),keeping=false,openRequest=0;
function cancelImport(){
 openRequest++;
 const dlg=$('import-choice');
 if(dlg){dlg.close();dlg.remove()}
}
function validSession(){return privacy===stamp()&&owner===account()}
function discard(){
 keeping=false;cancelImport();notes={};resetPlan();try{sessionStorage.removeItem(cacheKey)}catch{}
 privacy=stamp();owner=account();route();message('Account changed. Drafts from the earlier visit have been cleared.')
}
addEventListener('storage',e=>{if(e.key==='bb.privacy.v1'||e.key===null)discard()});
addEventListener('pageshow',()=>{if(!validSession())discard()});
function keep(silent=false){
 if(!validSession()){discard();return false}
 try{
  const item=JSON.stringify({format:'bb-study-private-2',entries:Object.fromEntries(marked()),goals:goalList(),owner:account(),privacy:stamp()});
  sessionStorage.setItem(cacheKey,item);
  keeping=true;
  if(!silent)message('Drafts and further edits will be kept for one return in this tab. Clear them before sharing the device.');
  return true
 }catch{
  keeping=false;
  try{sessionStorage.removeItem(cacheKey)}catch{}
  message('This browser could not save the latest changes. Save a private file before leaving.');return false
 }
}
function changed(){if(keeping)keep(true)}
const has=c=>!!c&&(c.sourceStep?.trim()||c.response.trim()||practiceText(c)||c.credit.trim()||c.links.length||c.status!=='Plan');
const marked=()=>Object.entries(notes).filter(([k,v])=>map.has(k)&&has(v));
const config={shelf:{grade:'',subject:'',goal:'',q:''},sources:{grade:'',subject:'',goal:'',q:''}};
const pageOf=c=>c.kind==='Worksheet'?'shelf':'sources';
function track(){return '<p class="hint">Your private file keeps drafts, your course plan and a personal checklist. Use “Keep for one return” on your own device to resume once in the same tab. A guide confirms XP separately. Anyone using this tab can see your open record.</p><div class="row"><button data-act="save">Save a private file</button><button data-act="keep">Keep for one return</button><button data-act="open">Open my file</button><button class="textlink" data-act="clear">Clear tab</button></div><div class="notice" role="status" id="notice"></div>'}
function ink(){
 let marks=Array.from({length:16},(_,i)=>'<g transform="rotate('+i*22.5+')"><path d="M0 -88v9" /><path d="M0 -67Q'+(i%2?12:7)+' -48 0 -29Q'+(i%2?-12:-7)+' -48 0 -67Z" fill="'+(i%2?'#f6f1df':'#cfb875')+'" /></g>').join('');
 return '<div class="badge" aria-hidden="true"><svg viewBox="-100 -100 200 200" stroke="#245a50" stroke-width="1.25" fill="none"><circle r="95"/><circle r="91"/><circle r="75"/>'+marks+'<circle r="24" stroke="#924a2c"/><path d="M0 -18L6 0L0 18L-6 0Z" fill="#a55331"/><path d="M-18 0L0 -6L18 0L0 6Z" fill="#204f46"/></svg></div>'
}
// Goals are user-defined. A shared assignment can supply draft work for several
// expectations without changing the assignment ID, the guide record or its XP.
const subjects=distinct(cards.filter(c=>c.kind==='Worksheet').map(c=>c.subject));
const grades=Array.from({length:12},(_,i)=>i+1);
const fold=v=>String(v).trim().normalize('NFC').replace(/\s+/g,' ').toLowerCase();
const goalKey=t=>JSON.stringify([t.fw,t.subject,t.grade,t.course,t.term,t.criterion].map(fold));
const goalText=t=>[t.fw,t.course,t.term,'Grade '+t.grade,t.subject,t.criterion].filter(Boolean).join(' · ');
const uniqueGoals=list=>[...new Map(list.map(t=>[goalKey(t),t])).values()];
const goalList=()=>uniqueGoals([...goals,...marked().flatMap(([,n])=>n.links)]);
const practiceText=(n)=>n?.practice?.trim()||'';
const recorded=n=>!!(n.response.trim()||practiceText(n));
const linkedGoals=()=>{
 const rows=goalList().map(t=>({t,work:[]}));
 const byKey=new Map(rows.map(r=>[goalKey(r.t),r]));
 for(const [id,n] of marked())for(const t of n.links)byKey.get(goalKey(t)).work.push({id,n});
 return rows.map((r,i)=>({...r,i,state:!r.work.length?'No activity':r.work.some(v=>recorded(v.n))?'Work recorded':'No work yet'}))
};
const planFields=['fw','course','term','subject','grade','state','query'];
const planFilters={};
function resetPlan(){goals=[];for(const key of planFields)planFilters[key]=''}
function inPlan(key){return $('plan-'+key)}
function sharePlan(){
 if(!validSession())return discard();
 const list=goalList();
 if(!list.length)return message('Add a goal first.');
 download({format:'bb-study-private-2',entries:{},goals:list},'BB-course-plan.json');
 message('The plan file contains the course labels and goals you entered. Responses, credits and checklist steps stay in your Field Book.')
}
function coverage(){
 document.title='Course plan · The Field Book';
 const rows=linkedGoals();
 const filter=(key,name,values)=>'<label>'+name+'<select id="plan-'+key+'"><option value="">All</option>'+opts(values,planFilters[key])+'</select></label>';
 const values=k=>distinct(rows.map(r=>r.t[k]).filter(Boolean));
 main.innerHTML='<section class="mast"><div><div class="eyebrow">Private course plan</div><h1>What still needs work?</h1>'+
  '<p>Enter the goals in your course outline. Match a worksheet or a source study to each one. Compare your plans across subjects, grades, terms and frameworks.</p>'+
  '<p class="hint">This list counts the goals you enter. It cannot establish official curriculum alignment or proficiency. See <a href="/bb/play/account/#progress">My progress</a> for your saved work.</p></div>'+ink()+'</section>'+
  '<details class="module noprint" id="plan-entry"'+(!rows.length?' open':'')+'><summary>Add course goals</summary>'+
  '<p class="hint">Use one line for each issue or expectation. You can paste a list for the same course and term. Include a code if your guide uses one. Leave out names.</p>'+
  '<form id="plan-form"><div class="fields">'+
  '<label>Framework<input id="target-fw" required list="frameworks" maxlength="70" placeholder="Choose or type a framework"><datalist id="frameworks">'+opts(distinct([...fw,...values('fw')]))+'</datalist></label>'+
  '<label>Course<input id="target-course" maxlength="70" required placeholder="Course name or code"></label>'+
  '<label>Grade<select required id="target-grade"><option value="">Choose a grade</option>'+opts(grades)+'</select></label>'+
  '<label>Subject<select required id="target-subject"><option value="">Choose a subject</option>'+opts(subjects)+'</select></label>'+
  '<label>Term<input id="target-term" required maxlength="30" placeholder="Term, semester or full year"></label></div>'+
  '<label>Issues or expectations<textarea required rows="4" id="target-list" maxlength="42000" placeholder="One goal per line, up to 210 characters each"></textarea></label>'+
  '<div class="row"><button class="go" type="submit">Add to plan</button><span class="hint" role="status" id="plan-feedback"></span></div></form></details>'+
  '<section class="module noprint">'+track()+'<button data-act="plan-export">Download goals only</button> <small>Use Open my file to import a plan or a complete Field Book.</small></section>'+
  '<div class="row results"><h2>My goals</h2><button id="plan-print" class="noprint">Print these goals</button></div>'+
  '<div class="fields noprint plan-filters">'+filter('fw','Framework',values('fw'))+filter('course','Course',values('course'))+filter('term','Term',values('term'))+filter('subject','Subject',values('subject'))+filter('grade','Grade',values('grade').sort((a,b)=>a-b))+
  filter('state','Evidence',['No activity','No work yet','Work recorded'])+
  '<label>Issue, code or keyword<input type="search" id="plan-query" value="'+esc(planFilters.query)+'"></label><button id="reset-plan">Show all goals</button></div>'+
  '<div id="plan-totals" class="plan-totals" role="status"></div><p class="hint">A response or a description of your work counts as recorded. A course link or a checklist tick alone leaves the goal open. The same draft can support several goals.</p>'+
  '<div id="plan-rows"></div>';
 function reset(){for(const key of planFields)planFilters[key]=inPlan(key).value=''}
 function update(){
  for(const key of planFields)planFilters[key]=inPlan(key).value;
  const results=rows.filter(({t,state})=>planFields.every(k=>!planFilters[k]||
    (k==='query'?fold(goalText(t)).includes(fold(planFilters.query)):planFilters[k]===String(k==='state'?state:t[k]))));
  const count=s=>results.filter(r=>r.state===s).length;
  $('plan-totals').innerHTML=[['Goals in view',results.length+' / '+rows.length],...['No activity','No work yet','Work recorded'].map(s=>[s,count(s)])].map(([s,n])=>'<div><strong>'+n+'</strong> '+s+'</div>').join('');
  $('plan-rows').innerHTML=results.map(({t,work,i,state})=>{
   const candidate=cards.find(c=>c.kind==='Worksheet'&&c.grade===t.grade&&c.subject===t.subject);
   const suggested=candidate&&!work.some(w=>w.id===candidate.id);
   return '<article class="module plan-row"><div class="eyebrow">'+esc([t.fw,t.course,t.term,'Grade '+t.grade,t.subject].filter(Boolean).join(' · '))+'</div>'+
    '<h3>'+esc(t.criterion)+'</h3><p><b>'+state+'</b></p>'+
    work.map(({id,n})=>'<p><a data-ref-draft href="'+esc(hrefFor(map.get(id)))+'">'+esc(map.get(id).reference||map.get(id).title)+'</a> · '+(recorded(n)?'Response recorded':'No response')+' · '+esc(n.status)+'</p>').join('')+
    '<div class="noprint">'+(suggested?'<p class="hint">Same grade and subject · <a href="#'+candidate.id+'">'+esc(candidate.title)+'</a>. Check the task before linking it.</p>':'')+
    '<p class="hint">Use Course links on any <a href="#shelf">worksheet</a> or <a href="#sources">linked activity</a> to add it here.</p>'+
    '<button class="textlink" data-forget-goal="'+i+'">Remove goal</button></div></article>'
  }).join('')||'<p class="module">'+(rows.length?'No goals match those filters.':'Add goals above or open a saved plan to begin.')+'</p>'
 }
 for(const key of planFields)inPlan(key).oninput=update;
 $('reset-plan').onclick=()=>{reset();update()};
 $('plan-print').onclick=()=>window.print();
 $('plan-form').onsubmit=ev=>{
  ev.preventDefault();if(!validSession())return discard();
  const values=key=>$('target-'+key).value.trim();
  const report=$('plan-feedback');
  const batch=values('list').split(/\r?\n/).map(v=>v.trim()).filter(Boolean).map(criterion=>({grade:Number(values('grade')),subject:values('subject'),course:values('course'),term:values('term'),fw:values('fw'),criterion}));
  if(!batch.length||batch.some(t=>!t.fw||!t.course||!t.term||t.criterion.length>210)){
   report.textContent='Enter the framework, course, term and at least one goal. Limit each line to 210 characters.';return
  }
  const prev=goalList(),next=uniqueGoals([...prev,...batch]);
  if(next.length>20000){report.textContent='This file has reached its limit. Save a copy before starting another plan.';return}
  const keepFields=Object.fromEntries(['fw','course','term','grade','subject'].map(k=>[k,values(k)]));
  goals=next;reset();changed();coverage();
  $('plan-entry').open=true;
  for(const [k,v] of Object.entries(keepFields))$('target-'+k).value=v;
  const added=next.length-prev.length;
  $('plan-feedback').textContent=added+' added · '+(batch.length-added)+' already on the plan.';
  $('target-list').focus()
 };
 $('plan-rows').onclick=e=>{
  const b=e.target.closest('[data-forget-goal]');if(!b)return;
  const row=rows[Number(b.dataset.forgetGoal)];
  if(!row||!confirm('Remove this goal and its links from the plan? All responses and other goals will stay.'))return;
  const keep=t=>goalKey(t)!==goalKey(row.t);
  goals=goals.filter(keep);
  for(const n of Object.values(notes))n.links=n.links.filter(keep);
  changed();coverage()
 };
 update()
}
const notebookSubjects={"Art":"Keep a small sketch or visual mark beside the detail you noticed. Explain what changes when you try another visual choice.","Computing":"Trace the steps of your procedure and label its input and output. Keep one test that works and one that shows a limit.","Design":"Draw or describe your first design and label the constraint that matters. Record what you change after a test.","ESL":"Keep the original phrase and your own version side by side. Mark the form or meaning you were checking.","Economics":"Make a record of the quantities, choices and assumptions. Label what would change if the conditions changed.","English":"Keep the actual words or scene clue beside your interpretation, then record any revised reading without erasing the first.","Geography":"Draw or label the map, scale, direction or place evidence your question requires. Keep what you know separate from your inference.","History":"Record the source, date and detail that supports your account. Distinguish the evidence from what you infer about the past.","Law":"Write the rule or condition, the facts it applies to and the conclusion. Keep a possible different reading visible.","Mathematics":"Show your calculation, diagram or model as well as the result. Leave room to test the same reasoning with a different case.","Media Studies":"Mark a specific image, sound, framing or edit and record what it makes you think. Keep another plausible reading beside it.","Music":"Mark the sound, beat, pattern or rest you are comparing. Keep a record of what you heard and what you changed.","Philosophy":"Write your claim, its reason and a possible objection. Keep a space for a revision if the objection changes your view.","Politics and Civics":"Separate the decision, the authority for it and the consequence for different people. Identify the evidence that supports each.","Science":"Record the observation and what you predict or infer. Keep the conditions or measurements that would let another learner check it.","Sociology":"Separate what people actually did or said from your interpretation. Record a competing explanation and what could help distinguish it."};
function noteFor(c,second=false){
 const source=c.sourceKey&&policy[c.sourceKey];
 const id=esc(c.code)+(source?' · '+esc(c.sourceKey):'');
 const lead=second?'On the same dated notebook page, label this the second problem ('+id+'). Keep your first response as it was, then mark the clue or method you carried into this new case.':
  'Date a page in your own notebook and write '+id+' · '+esc(c.title)+(/[.!?]$/.test(c.title)?' ':'. ')+(source?'Record the assigned source, its exact page or section and the difference between what the source says and your own interpretation. Follow the source condition given above.':c.grade<=3?'Draw or write your first idea and put the clue that helped you beside it.':esc(notebookSubjects[c.subject]||'Keep the evidence and your own explanation together.'));
 return '<div class="field-notebook" aria-label="Your paper notebook"><strong>A note from the Rainbow Spirit</strong><p>'+lead+'</p><p>Show your guide the page when you are ready. A digital copy is optional'+(second?', and the second problem remains part of this assignment.':'.')+'</p></div>';
}
function fieldReturnURL(c,second=false){
 if(c.sourceKey&&(!policy[c.sourceKey]?.eligible||!Object.hasOwn(titles,c.sourceKey)))return '';
 const url=new URL(hrefFor(c),'https://seminarschools.com/bb/study/');
 if(second&&c.practice)url.searchParams.set('second',c.id);
 return url.href;
}
function secondRequested(c){const p=new URLSearchParams(location.search).getAll('second');return !!c.practice&&p.length===1&&p[0]===c.id}
function fieldQR(c,second=false){
 const url=fieldReturnURL(c,second);if(!url)return '';
 const qr=qrcode(0,'M');qr.addData(url);qr.make();
 return qr.createSvgTag({cellSize:1,margin:4,scalable:true,title:{id:'field-qr-'+c.id+(second?'-second':''),text:'Return to '+c.code+(second?' second problem':'')}});
}
function sourceSelection(raw){
 const key=String(raw||'').trim().toUpperCase();
 if(!/^TR-\d{4}$/.test(key)||!Object.hasOwn(policy,key))return {href:'',notice:'Enter a listed source code, for example TR-0001.'};
 const rule=policy[key];
 if(!rule.eligible||!Object.hasOwn(titles,key))return {href:'',notice:rule.use+' · '+rule.condition};
 return {href:'/bb/study/?source='+encodeURIComponent(key)+'#bb-study-resource',notice:''};
}
function sourceFinder(){
 return '<form class="module noprint" id="source-finder"><label>Find a source by code <input id="source-code" maxlength="12" placeholder="TR-0001" autocomplete="off"></label><p class="hint">Use a source code on your printed notebook activity and follow the source condition with your guide.</p><button type="submit">Open source activity</button><p role="status" id="source-code-status"></p></form>';
}
function fieldReturn(c,second=false){
 const url=fieldReturnURL(c,second);if(!url)return '';
 const base='seminarschools.com/bb/study/';
 const locator=c.sourceKey?'Open Linked activities, enter '+esc(c.sourceKey)+' in Find a source by code, and follow your guide’s source condition.':'Find '+esc(c.code)+' in '+(c.kind==='Worksheet'?'Worksheets':'Linked activities')+(second?', then open the second problem.':'.');
 return '<div class="printOnly field-return"><span>'+fieldQR(c,second)+'</span><small><a href="'+esc(url)+'">'+base+'</a><br>Grade '+c.grade+' · '+esc(c.code)+(second?' · Second problem':'')+'<br>'+locator+' The QR opens the exact activity.</small></div>';
}
function renderPractice(c,n){
 if(!c.practice)return;
 const {ask,proof}=c.practice;
 const panel=document.createElement('details');
 panel.className='second noprint';panel.open=!!n.practice||secondRequested(c);
 panel.innerHTML='<summary>Try a second problem</summary><p class="hint">Use this task for more practice under the same assignment. It earns no extra XP.</p><p class="challenge">'+esc(ask)+'</p><p><b>What to show in your notebook</b> · '+esc(proof)+'</p>'+noteFor(c,true)+
 '<label>My second response<textarea id="practice" rows="5" maxlength="11000"></textarea></label>'+
 '<div class="row"><button data-act="print-practice">Print second problem</button><button data-act="blank-practice">Print a blank copy</button></div>';
 $('answer-print').after(panel);
 const page=document.createElement('section');page.id='second-print';
 page.innerHTML='<p class="eyebrow">Grade '+c.grade+' · '+esc(c.subject)+' · '+esc(c.code)+'</p><h2>'+esc(c.title)+' · Second problem</h2><p class="scene">'+esc(c.scene)+'</p><p class="challenge">'+esc(ask)+'</p><p class="proof"><b>What to show in your notebook</b> · '+esc(proof)+'</p>'+noteFor(c,true)+fieldReturn(c,true)+'<p class="hint">Part of the same assignment. Show your own contribution.</p><p class="print" id="second-answer"></p><p class="print" id="second-credit"></p>';
 main.append(page)
}
function printPractice(blank){
 document.body.classList.add('second-copy');displayPrint(blank);window.print()
}

function shelf(mode){
 let src=mode==='sources',f=config[mode],data=cards.filter(c=>pageOf(c)===mode);
 document.title=src?'Linked activities · The Field Book':'The Field Book · Bookworm Burrows';
 main.innerHTML='<div class="mast"><div><div class="eyebrow">'+(src?'16 activities · Across the school':'Grades 1 to 12 · 16 subjects')+'</div><h1>'+(src?'Linked activities':'The Field Book')+'</h1><p>'+(src?'Bring a source, scene or game to your guide. Each activity asks for an original contribution. Agree on a new assignment before reusing earlier work.':'Solve a problem with your character or on your own. Each worksheet offers a second problem for practice. Start at any grade.')+'</p><p class="hint">'+(src?'<a href="#shelf">Browse all 192 grade worksheets</a>':'<a href="#sources">Explore 16 linked activities</a> from Grammar Logic, stories, games and more.')+'</p></div>'+ink()+'</div>'+(src?sourceFinder():'')+'<div class="filters"><label>Grade<select id="grade"><option value="">All grades</option>'+opts([...new Set(data.map(c=>c.grade))].sort((a,b)=>a-b),f.grade)+'</select></label><label>Subject<select id="subject"><option value="">All subjects</option>'+opts(distinct(data.map(c=>c.subject)),f.subject)+'</select></label><label>Practise<select id="goal"><option value="">Any skill</option>'+opts(distinct(data.map(c=>skills[c.targets])),f.goal)+'</select></label><label>Find a problem<input type="search" id="q" placeholder="Try a word or idea" value="'+esc(f.q)+'"></label><button id="reset">Reset</button></div><div class="row results"><strong id="count" role="status"></strong><a href="#notes">My record ('+marked().length+')</a></div><section class="cards" id="cards" aria-label="Activities"></section><section class="module"><h2>Taking a break?</h2>'+track()+'</section>';
 function update(){
  let found=data.filter(c=>(!f.grade||String(c.grade)===f.grade)&&(!f.subject||c.subject===f.subject)&&(!f.goal||skills[c.targets]===f.goal)&&f.q.trim().toLowerCase().split(/\s+/).every(w=>[c.title,c.subject,c.topic,c.task,c.practice?.ask,c.sourceName,c.code,c.proof,skills[c.targets]].join(' ').toLowerCase().includes(w)));
  if(!src) found.sort((a,b)=>a.grade-b.grade);
  $('count').textContent=found.length+(found.length===1?' activity':' activities');
  $('cards').innerHTML=found.map(c=>'<a class="card" href="#'+c.id+'"><span class="label">Grade '+c.grade+' · '+esc(c.subject)+'</span><h2>'+esc(c.title)+'</h2><p>'+esc(src?c.sourceName:c.scene)+'</p><span class="tail"><span>'+esc(has(notes[slot(c.id)])?notes[slot(c.id)].status+' · ':'')+esc(skills[c.targets])+'</span><span aria-hidden="true">↗︎</span></span></a>').join('')||'<p>No exact match. Try another skill or reset your filters.</p>'
 }
 Object.keys(f).forEach(k=>$(k).oninput=()=>{f[k]=$(k).value;update()});
 if(src)$('source-finder').onsubmit=ev=>{ev.preventDefault();const found=sourceSelection($('source-code').value);if(!found.href){$('source-code-status').textContent=found.notice;return}history.pushState(null,'',found.href);route()};
 $('reset').onclick=()=>{Object.keys(f).forEach(k=>f[k]=$(k).value='');update();$('grade').focus()};update()
}
function record(){
 let records=marked(),shown=records.filter(x=>x[1].status==='Shown').length;
 document.title='My record · The Field Book';
 main.innerHTML='<section class="mast"><div><div class="eyebrow">Private checklist</div><h1>My record</h1><p>'+records.length+' saved in this tab · '+shown+' marked shown by you</p><p>Check <a href="/bb/play/account/">My characters</a> to see saved responses. Ask your guide about credit separately.</p><p><a href="#coverage">Check my course plan and gaps</a></p></div>'+ink()+'</section><section class="module">'+track()+'</section><div class="row results"><h2>My assignments</h2><button class="noprint" id="print-record">Print the list</button></div><div class="row noprint"><label>Framework<select id="fw"><option value="">All frameworks</option>'+opts(distinct(records.flatMap(([_,r])=>r.links.map(t=>t.fw))))+'</select></label><label>Term, course or expectation<input type="search" id="term" placeholder="Search my links"></label></div><div id="record-list"></div>';
 function update(){
  const f=$('fw').value,q=$('term').value.trim().toLowerCase(),links=[];
  for(const [id,v] of records){
   const c=map.get(id),l=v.links.filter(t=>(!f||t.fw===f)&&goalText(t).toLowerCase().includes(q));
   if((f||q)&&!l.length)continue;
   links.push('<article class="module"><div class="label">'+esc(c.subject)+' · Grade '+c.grade+' · '+esc(v.status)+'</div><h3><a data-ref-draft href="'+esc(hrefFor(c))+'">'+esc(c.reference||c.title)+'</a></h3><p>'+esc(skills[c.targets])+' · '+esc(c.topic)+'</p>'+l.map(t=>'<p class="hint">'+esc(goalText(t))+'</p>').join('')+'</article>');
  }
  $('record-list').innerHTML=links.join('')||'<p class="module">No matching work in this tab. <a href="#shelf">Choose a worksheet</a> or open your private file.</p>'
 }
 $('print-record').onclick=()=>window.print();$('fw').oninput=$('term').oninput=update;update()
}
function write(c){
 let n=notes[active]??=empty(),same=cards.filter(v=>v.kind==='Worksheet'&&v.subject===c.subject),prev=same.find(v=>v.grade===c.grade-1),next=same.find(v=>v.grade===c.grade+1);
 document.title=c.title+' · The Field Book';
 main.innerHTML='<nav class="trail"><a href="#'+pageOf(c)+'">← '+(pageOf(c)==='shelf'?'Worksheets':'Linked activities')+'</a><span class="label">'+esc(c.code)+'</span></nav><div class="detail"><article class="sheet"><div class="eyebrow">Grade '+c.grade+' · '+esc(c.subject)+'</div><h1>'+esc(c.title)+'</h1><p class="scene">'+esc(c.scene)+'</p><p class="challenge">'+esc(c.ask)+'</p><p class="proof"><strong>What to show in your notebook</strong> · '+esc(c.proof)+'</p>'+noteFor(c)+fieldReturn(c)+'<p class="hint">Your goal is to '+esc(skills[c.targets].toLocaleLowerCase())+'.</p><p class="source noprint"><a href="'+esc(c.source)+'" target="_blank" rel="noopener noreferrer">'+esc(c.sourceName)+' ↗︎</a> <small>'+(c.source.startsWith('https:')?'Opens the school website':'Opens in a new tab')+'</small></p><p class="printOnly hint">'+esc(c.sourceName)+' · '+esc(c.source.startsWith('/')?'https://seminarschools.com'+c.source:c.source)+'</p><details><summary>See a worked example</summary><p>'+esc(c.model)+'</p></details><details><summary>Try a harder version</summary><p>'+esc(c.extension)+'</p><p class="hint">Included in this activity. Agree with your guide before starting any separate work.</p></details><p class="printOnly field-model">Example · '+esc(c.model)+'</p><p class="printOnly field-model">Optional challenge · '+esc(c.extension)+'</p><label>My work<textarea id="response" rows="6" maxlength="11000" placeholder="Write here, or describe what you will show on paper or aloud."></textarea></label><p class="print" id="answer-print"></p><label>My contribution or source credit <small>(optional)</small><textarea id="credit" rows="2" maxlength="800" placeholder="For shared work, describe your own part. Use fictional names."></textarea></label><p class="print" id="credit-print"></p><div class="row"><button data-act="print">Print worksheet</button><button data-act="save">Save private file</button><button data-act="keep">Keep for one return</button><button data-act="blank" class="textlink">Print blank</button></div><p class="hint noprint">Work stays in this tab until you save a file or choose to take a copy to your character. Save before reloading.</p><div id="notice" role="status" class="notice"></div></article><aside><section><h2>Bring it to your guide</h2><p>Agree on the task before starting. Your own paper notebook is a valid record. Online saves are optional and private. Bring the finished work to your guide for any credit.</p><button class="go" data-act="preview">Check my response</button><div id="review" aria-live="polite"></div><p class="hint">You can also show work in person. Your guide checks your contribution.</p></section><section><h2>My checklist</h2><p class="hint">A personal reminder. Your guide confirms credit separately.</p><label>Current step<select id="status">'+opts(progress,n.status)+'</select></label><p><a href="#notes">See my record</a> · <a href="#coverage">My course plan</a></p><button data-act="clear" class="textlink">Clear tab</button></section><section><h2>Course links</h2><p class="hint">Match a course with your guide. One task can meet several goals. Each has its own evidence standard.</p><div id="link-list"></div><div id="planned-match"></div><p class="hint"><a href="#coverage">Plan goals or check gaps</a></p><p class="hint" id="feedback" role="status"></p><details><summary>Add a course or term</summary><label>Framework<select id="framework">'+opts(fw)+'</select></label><label>Course or curriculum<input maxlength="70" id="course"></label><label>Term<input maxlength="30" id="period"></label><label>Issue or expectation<textarea id="criterion" rows="3" maxlength="210"></textarea></label><button data-act="attach">Add link</button></details>'+(c.refs.length?'<details><summary>Check curriculum sources</summary><p class="hint">Possible practice connections. Your teacher decides whether the work meets a local expectation.</p>'+c.refs.map(k=>'<p class="hint"><a target="_blank" rel="noopener noreferrer" href="'+esc(refs[k][2])+'">'+esc(refs[k][0])+' ↗︎</a><br>'+esc(refs[k][1])+'</p>').join('')+'</details>':'')+'</section>'+(prev||next?'<section><h2>Another problem</h2>'+[prev,next].filter(Boolean).map(v=>'<p><a href="#'+v.id+'">Grade '+v.grade+' · '+esc(v.title)+'</a></p>').join('')+'</section>':'')+'</aside></div>';
 if(c.reference){
  const context=document.createElement('div');context.className='bb-source-context';
  const rule=policy[c.sourceKey];
  const label=document.createElement('strong');label.textContent=rule.title+' · '+c.sourceKey;
  const use=document.createElement('span');use.className='bb-source-condition';use.textContent=rule.use+' · '+rule.condition;
  const access=document.createElement('span');access.className='bb-access-note';access.textContent=rule.notice;
  context.append(label,document.createElement('br'),use,document.createElement('br'),access,' All choices share one assignment.');
  main.querySelector('.sheet h1').after(context);
  if(rule.step){
   // Never route a learner to a solution bank or a full teaching pack here.
   main.querySelector('.sheet .source').remove();
   main.querySelector('.sheet .printOnly.hint')?.remove();
   const first=document.createElement('div');
   first.innerHTML='<label>'+esc(rule.step)+'<textarea id="source-step" rows="3" maxlength="1200"></textarea></label><p class="printOnly field-source-step"><strong>Before you answer:</strong> '+esc(rule.step)+' Write your first step in your notebook or in the space below.</p><p id="step-print" class="print"></p><p class="hint noprint" role="status" id="step-note"></p>';
   context.after(first);
   const field=$('source-step'),button=main.querySelector('[data-act="preview"]');
   field.value=n.sourceStep||'';
   const refresh=()=>{
    const lock=field.value.trim().length<8;
    const response=$('response');
    if(response.readOnly!==lock){
     // Chromium 138 can leave the editor inert on a read-only to editable
     // transition. Reattach the same node so drafts and handlers survive.
     const label=response.parentNode;
     response.remove();
     response.readOnly=lock;
     label.appendChild(response);
    }
    button.disabled=lock;
    $('step-note').textContent=lock?(rule.attemptFirst?'Record your first attempt before answering. Ask your guide for the problem alone.':'Identify the assigned student passage before answering.')+' Use at least eight characters.':
      (rule.attemptFirst?'Keep answers closed unless your guide releases a comparison after your attempt.':'Use the assigned passage only.');
    for(const d of main.querySelectorAll('.sheet details'))d.hidden=lock;
   };
   field.oninput=()=>{n.sourceStep=field.value;refresh();$('review').replaceChildren();displayPrint();changed()};
   refresh();
  }
 }else if(c.id===resourceId){
  const note=document.createElement('p');note.className='hint';
  note.textContent='You can draft here. To send this work, choose one eligible TR code from the catalogue on the account page. Keep your source with the task.';
  main.querySelector('.sheet h1').after(note);
 }
 renderPractice(c,n);
 for(let key of (c.practice?['response','practice','credit']:['response','credit'])){
  $(key).value=n[key];$(key).oninput=()=>{n[key]=$(key).value;$('review').replaceChildren();if(n.status==='Plan'&&n[key].trim())$('status').value=n.status='Working';displayPrint();changed()}
 }
 $('status').onchange=()=>{n.status=$('status').value;changed()};
 displayPrint();displayLinks()
}
function displayPrint(blank=false){
 let n=notes[active];if(!n||!$('answer-print'))return;
 if($('second-answer')){
  $('second-answer').textContent=blank?'':n.practice;
  $('second-credit').textContent=blank||!n.credit?'':'Contribution or source · '+n.credit;
 }
 if($('step-print'))$('step-print').textContent=blank?'':n.sourceStep||'';
 const card=map.get(active),rule=card?.sourceKey&&policy[card.sourceKey];
 const locked=!!(rule?.step&&(blank||(n.sourceStep||'').trim().length<8));
 document.body.classList.toggle('field-print-step-locked',locked);
 for(const item of main.querySelectorAll('.sheet .field-model'))item.hidden=locked;
 $('answer-print').textContent=blank?'':n.response;$('credit-print').textContent=blank||!n.credit?'':'Contribution or source · '+n.credit;
}
function displayLinks(){
 $('link-list').innerHTML=notes[active].links.map((t,i)=>'<p class="hint">'+esc(goalText(t))+' <button class="textlink" data-remove="'+i+'">Remove link</button></p>').join('');
 const available=goalList().filter(t=>!notes[active].links.some(l=>goalKey(t)===goalKey(l)));
 const c=map.get(active),match=t=>t.grade===c.grade&&t.subject===c.subject;
 available.sort((a,b)=>Number(match(b))-Number(match(a)));
 const box=$('planned-match');
 box.innerHTML=available.length?'<label>Goal in my plan<select id="planned-choice"><option value="">Choose a goal</option>'+available.map((t,i)=>'<option value="'+i+'">'+esc(goalText(t))+'</option>').join('')+'</select></label><p class="hint" id="selected-goal"></p><button id="use-goal">Link this goal</button>':'';
 if(!available.length)return;
 const selected=()=>available[$('planned-choice').value];
 $('planned-choice').onchange=()=>{$('selected-goal').textContent=selected()?goalText(selected()):''};
 $('use-goal').onclick=()=>{if(selected())addLink(selected());else $('planned-choice').focus()}
}
function addLink(t){
 const links=notes[active].links;
 if(links.length>=20||links.some(k=>goalKey(k)===goalKey(t))){$('feedback').textContent='Already added or list full.';return false}
 const next=uniqueGoals([...goals,t]);
 if(next.length>20000){$('feedback').textContent='Save a copy and start a new plan before adding more goals.';return false}
 goals=next;
 links.push(t);displayLinks();$('feedback').textContent='Added to this tab. Save a private file before leaving.';changed();
 return true
}
function attach(){
 const c=map.get(active),t={fw:$('framework').value,course:$('course').value.trim(),term:$('period').value.trim(),criterion:$('criterion').value.trim(),grade:c.grade,subject:c.subject};
 if(!t.course||!t.criterion)return $('feedback').textContent='Enter a course and a specific goal.';
 if(addLink(t))$('criterion').value=''
}
function message(t){if($('notice'))$('notice').textContent=t}
function download(x,name){
 const url=URL.createObjectURL(new Blob([JSON.stringify(x)],{type:'application/json'}));
 let a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
}
function save(){
 if(!validSession())return discard();
 download({format:'bb-study-private-2',entries:Object.fromEntries(marked()),goals:goalList()},'BB-Field-Book-private.json');
 message('Keep this private file for your next visit. It contains your plan and all your drafts from this tab.')
}
function openData(x){
 const valid=(v,max)=>typeof v==='string'&&v.length<=max;
 if(!x||!['bb-study-private-1','bb-study-private-2'].includes(x.format)||!x.entries||Array.isArray(x.entries)||typeof x.entries!=='object')throw Error();
 const target=(t,c)=>{
  // Files predating the planner stored course links under the worksheet itself.
  if(!t||!valid(t.fw,70)||!t.fw.trim()||!valid(t.course,70)||!t.course.trim()||!valid(t.term,30)||!valid(t.criterion,210)||!t.criterion.trim())throw Error();
  const grade=t.grade===undefined?c?.grade:t.grade,subject=t.subject===undefined?c?.subject:t.subject;
  if(!grades.includes(grade)||!cards.some(a=>a.subject===subject))throw Error();
  return {fw:t.fw.trim(),course:t.course.trim(),term:t.term.trim(),criterion:t.criterion.trim(),grade,subject}
 };
 const plan=x.goals===undefined?[]:x.goals;
 if(!Array.isArray(plan)||plan.length>20000)throw Error();
 let fresh={};
 for(const [k,n] of Object.entries(x.entries)){
  const c=map.get(k);
  if(!c||!n||!valid(n.response,11000)||!valid(n.credit,800)||!progress.includes(n.status)||!Array.isArray(n.links)||n.links.length>20)throw Error();
  const practice=n.practice===undefined?'':n.practice;
  if(!valid(practice,11000)||(practice&&!c.practice))throw Error();
  const links=uniqueGoals(n.links.map(t=>target(t,c)));
  const sourceStep=n.sourceStep===undefined?'':n.sourceStep;
  if(!valid(sourceStep,1200)||(sourceStep&&!c.sourceKey))throw Error();
  fresh[k]={response:n.response,sourceStep,practice,credit:n.credit,status:n.status,links}
 }
 const combined=uniqueGoals([...plan.map(t=>target(t)),...Object.values(fresh).flatMap(n=>n.links)]);
 if(combined.length>20000)throw Error();
 return {entries:fresh,goals:combined}
}
function applyFile(entries,plan,request){
 if(request!==openRequest)return;
 if(!validSession()){discard();return}
 if(plan.length>20000){cancelImport();return message('Too many goals to combine. Save your own file first.')}
 cancelImport();
 try{sessionStorage.removeItem(cacheKey)}catch{}
 notes=entries;resetPlan();goals=plan;keeping=false;route();
 message('Private file opened. XP is unchanged. Choose Keep for one return to save this set in the tab.')
}
function chooseImport(file,request){
 const here=Object.fromEntries(marked()),fresh=file.entries;
 if(!Object.keys(here).length&&!goals.length)return applyFile(fresh,file.goals,request);
 const all=uniqueGoals([...goalList(),...file.goals]);
 const conflicts=Object.keys(fresh).filter(k=>Object.hasOwn(here,k)&&has(fresh[k])&&JSON.stringify(here[k])!==JSON.stringify(fresh[k]));
 const incoming=Object.fromEntries(Object.entries(fresh).filter(([,v])=>has(v)));
 const dialog=document.createElement('dialog');
 dialog.id='import-choice';dialog.setAttribute('aria-labelledby','import-title');
 dialog.innerHTML='<h2 id="import-title">Open a private file</h2><p>Only combine drafts that belong to you. Each source edition keeps its own notes. Combining keeps goals from both plans.</p>'+
  '<p>Incoming file · '+Object.keys(incoming).length+' drafts · '+file.goals.length+' goals</p>'+
  (conflicts.length?'<p>These drafts differ. Choose which version to keep when combining the two sets.</p><ul>'+conflicts.map(k=>'<li>'+esc(map.get(k).reference||map.get(k).title)+'</li>').join('')+'</ul>':'')+
  '<div class="row"><button id="combine">'+(conflicts.length?'Combine and keep tab versions':'Combine drafts')+'</button>'+
  (conflicts.length?'<button id="prefer-file">Combine and use file versions</button>':'')+
  '<button class="textlink" id="replace-all">Replace all drafts and goals</button><button class="textlink" id="cancel-import">Cancel</button></div>';
 document.body.append(dialog);
 $('combine').onclick=()=>applyFile({...incoming,...here},all,request);
 if(conflicts.length)$('prefer-file').onclick=()=>applyFile({...here,...incoming},all,request);
 $('replace-all').onclick=()=>{if(confirm('Replace all drafts and goals in this tab with this file? Cancel to save your current drafts first.'))applyFile(fresh,file.goals,request)};
 $('cancel-import').onclick=cancelImport;
 dialog.oncancel=cancelImport;
 dialog.showModal()
}
$('open-file').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 cancelImport();const request=openRequest;
 try{
  if(f.size>64000000)throw Error();
  const fresh=openData(JSON.parse(await f.text()));
  if(request!==openRequest)return;
  if(!validSession()){discard();return}
  chooseImport(fresh,request)
 }catch{if(request===openRequest){cancelImport();message('This file cannot be opened as a Field Book. Your drafts are unchanged.')}}
};
function preview(){
 if(!validSession())return discard();
 let n=notes[active],c=map.get(active),out=$('review');
 if(policy[c.sourceKey]?.step&&n.sourceStep.trim().length<8)return message(policy[c.sourceKey].step);
 let text=[n.response.trim(),practiceText(n)?'Second problem\n'+c.practice.ask+'\nWhat to show · '+c.practice.proof+'\n\n'+practiceText(n):'',n.credit.trim()?'My contribution or source\n'+n.credit.trim():''].filter(Boolean).join('\n\n');
 out.innerHTML='<p class="hint">Save your drafts before leaving. Only your chosen text below will travel to the account page in this tab. Leave out personal details. Choose your character and review it again before submission.</p>'+(text?'<label>Text to take<textarea rows="5" id="out" maxlength="12000"></textarea></label><button data-act="send">Take this text</button>':'<p class="hint">Write a response first or open the assignment by itself.</p>')+'<p><a id="direct" href="/bb/play/account/#task='+c.id+'">Open assignment without text</a></p><p id="result" class="hint" role="status"></p>';
 if(text){
  $('out').value=text;
  if(practiceText(n)){
   const notice=document.createElement('p');notice.className='hint';
   notice.textContent='This draft includes the second problem. You can edit the excerpt. Both problems share one assignment.';
   $('out').parentElement.before(notice)
  }
  const remaining=()=>{const over=$('out').value.trim().length+(c.reference?c.reference.length+2:0)-12000;
   $('result').textContent=over>0?'Shorten this excerpt by '+over+' characters before continuing. The complete responses stay in the Field Book.':''};
  $('out').oninput=remaining;remaining();
  if(c.reference){
   const cite=document.createElement('p');cite.className='hint';cite.id='source-to-send';
   cite.textContent='Included with this text · '+c.reference+(n.sourceStep?' · '+n.sourceStep.trim():'');
   $('out').parentElement.before(cite)
  }
 }
 $('direct').onclick=e=>{try{if(sessionStorage.getItem('bb.pending.v1')!==null&&!confirm('Clear the previous text waiting for account review in this tab?')){e.preventDefault();return}sessionStorage.removeItem('bb.pending.v1')}catch{e.preventDefault();$('result').textContent='Tab storage is unavailable. Open My characters in a separate tab or bring a paper copy.'}}
}
function send(){
 if(!validSession())return discard();
 const c=map.get(active),value=$('out').value.trim(),response=(c.reference?c.reference+'\n\n':'')+value;if(response.length>12000)return $('result').textContent='Shorten your work so the source and response fit together.';if(!value)return $('result').textContent='Add some text or continue without it.';
 try{
  let key='bb.pending.v1';
  if(sessionStorage.getItem(key)!==null&&!confirm('Replace the previous text waiting for account review in this tab?'))return;
  const payload=JSON.stringify({id:c.id,response,...(c.sourceKey?{sourceId:c.sourceKey,sourceStep:notes[active].sourceStep.trim()}:{}),who:sessionStorage.getItem('bb.bound.who')||''});sessionStorage.setItem(key,payload);if(sessionStorage.getItem(key)!==payload)throw Error();
  location.assign('/bb/play/account/#task='+c.id)
 }catch{$('result').textContent='Your browser could not carry this text. Copy the selected text or use a paper copy.'}
}
document.addEventListener('click',e=>{
 let b=e.target.closest('button');if(!b)return;
 if(b.dataset.remove!=null){notes[active].links.splice(Number(b.dataset.remove),1);displayLinks();changed();return}
 switch(b.dataset.act){
 case 'plan-export':return sharePlan();
 case 'print-practice':return printPractice(false);
 case 'blank-practice':return printPractice(true);
 case 'save':return save();
 case 'keep':return keep();
 case 'open':return $('open-file').click();
 case 'preview':return preview();
 case 'send':return send();
 case 'print':displayPrint();return print();
 case 'blank':displayPrint(true);return print();
 case 'attach':return attach();
 case 'clear':
  if(!confirm('Remove every Field Book draft, course link and planned goal from this tab? Your downloaded files and account stay unchanged.'))return;
  try{if(String(JSON.parse(sessionStorage.getItem('bb.pending.v1')||'null')?.id||'').startsWith('bb-study-'))sessionStorage.removeItem('bb.pending.v1')}catch{}
  try{sessionStorage.removeItem(cacheKey)}catch{}
  keeping=false;cancelImport();notes={};resetPlan();route();message('Field Book drafts cleared from this tab.');break;
 }
});
function route(){
 document.body.classList.remove('second-copy');
 let id=location.hash.slice(1);active=map.has(id)&&!id.includes('@')?slot(id):'';
 const requested=new URLSearchParams(location.search).getAll('source');
 if(id===resourceId&&requested.length&&(requested.length!==1||!Object.hasOwn(titles,requested[0]))){
  active='';document.title='Choose a source · The Field Book';
  const rule=requested.length===1&&Object.hasOwn(policy,requested[0])?policy[requested[0]]:null;
  const prior=rule&&notes[resourceId+'@'+requested[0]];
  const reason=rule?esc(rule.use)+' · '+esc(rule.condition)+(prior?' Your earlier draft stays in your private file. You can save it again.':''):'This reference is unavailable for a source study. Check the title with your guide.';
  main.innerHTML='<section class="module"><h1>Choose a source</h1><p class="bb-source-hold">'+reason+'</p><p><a href="/teacherresources/">Choose another resource</a> or <a data-ref-draft href="?#bb-study-resource">open the general activity</a>.</p><p><a href="#notes">My record</a></p>'+track()+'</section>';
 }else if(active)write(map.get(active));else if(id==='notes')record();else if(id==='coverage')coverage();else shelf(id==='sources'?'sources':'shelf');
 if(focusOnRender){window.scrollTo(0,0);main.focus({preventScroll:true})}
 focusOnRender=true
}
document.querySelector('.skip').onclick=e=>{e.preventDefault();main.focus()};
document.addEventListener('click',e=>{
 const a=e.target.closest('a[data-ref-draft]');
 if(!a||e.button!==0||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
 e.preventDefault();history.pushState(null,'',a.href);route()
});
window.addEventListener('popstate',route);
window.addEventListener('hashchange',route);
window.addEventListener('afterprint',()=>{document.body.classList.remove('second-copy');displayPrint()});
window.addEventListener('pagehide',()=>{cancelImport();if($('review'))$('review').replaceChildren()});
try{
 const stored=JSON.parse(sessionStorage.getItem(cacheKey)||'null');
 sessionStorage.removeItem(cacheKey);
 if(stored&&stored.privacy===privacy&&stored.owner===owner){const loaded=openData(stored);notes=loaded.entries;goals=loaded.goals}
}catch{try{sessionStorage.removeItem(cacheKey)}catch{}}
route()
})();
