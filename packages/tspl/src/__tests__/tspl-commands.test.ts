import {
  blackMarkCommand,
  clsCommand,
  densityCommand,
  directionCommand,
  gapCommand,
  offsetCommand,
  printCommand,
  referenceCommand,
  sizeCommand,
  speedCommand,
  textCommand,
} from '../tspl-commands';

describe('TsplCommands', () => {
  describe('sizeCommand', () => {
    it('formats width/height in mm', () => {
      expect(sizeCommand(40, 30)).toBe('SIZE 40 mm,30 mm');
    });

    it('accepts fractional millimeters', () => {
      expect(sizeCommand(40.5, 30)).toBe('SIZE 40.5 mm,30 mm');
    });

    it('rejects a non-positive width', () => {
      expect(() => sizeCommand(0, 30)).toThrow(RangeError);
    });
  });

  describe('gapCommand', () => {
    it('formats gap/offset in mm, offset defaults to 0 at the call site', () => {
      expect(gapCommand(2, 0)).toBe('GAP 2 mm,0 mm');
      expect(gapCommand(3, 0)).toBe('GAP 3 mm,0 mm');
    });
  });

  describe('blackMarkCommand', () => {
    it('formats as BLINE', () => {
      expect(blackMarkCommand(3, 0)).toBe('BLINE 3 mm,0 mm');
    });
  });

  it('clsCommand', () => {
    expect(clsCommand()).toBe('CLS');
  });

  describe('directionCommand', () => {
    it('omits the mirror field when not given', () => {
      expect(directionCommand(0)).toBe('DIRECTION 0');
    });

    it('includes the mirror field when given', () => {
      expect(directionCommand(1, true)).toBe('DIRECTION 1,1');
      expect(directionCommand(1, false)).toBe('DIRECTION 1,0');
    });
  });

  it('referenceCommand', () => {
    expect(referenceCommand(10, 20)).toBe('REFERENCE 10,20');
  });

  describe('offsetCommand', () => {
    it('accepts negative values', () => {
      expect(offsetCommand(-2.5)).toBe('OFFSET -2.5 mm');
    });
  });

  describe('densityCommand', () => {
    it('formats the level', () => {
      expect(densityCommand(8)).toBe('DENSITY 8');
    });

    it('rejects out-of-range levels', () => {
      expect(() => densityCommand(16)).toThrow(RangeError);
      expect(() => densityCommand(-1)).toThrow(RangeError);
    });
  });

  describe('speedCommand', () => {
    it('formats the speed', () => {
      expect(speedCommand(4)).toBe('SPEED 4');
    });

    it('rejects an out-of-sanity-range speed', () => {
      expect(() => speedCommand(0)).toThrow(RangeError);
    });
  });

  describe('printCommand', () => {
    it('defaults reflected at the call site', () => {
      expect(printCommand(1, 1)).toBe('PRINT 1,1');
    });

    it('custom labels/copies', () => {
      expect(printCommand(2, 3)).toBe('PRINT 2,3');
    });
  });

  describe('textCommand', () => {
    it('all defaults', () => {
      expect(textCommand(10, 10, 'Hello')).toBe('TEXT 10,10,"1",0,1,1,"Hello"');
    });

    it('custom options, including alignment', () => {
      expect(
        textCommand(10, 10, 'Hi', { font: '3', rotation: 90, xMultiplier: 2, yMultiplier: 2, alignment: 'center' }),
      ).toBe('TEXT 10,10,"3",90,2,2,2,"Hi"');
    });

    it('rejects an invalid rotation', () => {
      expect(() => textCommand(0, 0, 'x', { rotation: 45 as never })).toThrow(RangeError);
    });

    it('rejects content containing a double quote', () => {
      expect(() => textCommand(0, 0, 'bad "quote"')).toThrow(RangeError);
    });

    it('rejects content containing a newline', () => {
      expect(() => textCommand(0, 0, 'line1\nline2')).toThrow(RangeError);
    });

    it('rejects an unsupported alignment reaching past the type system', () => {
      expect(() => textCommand(0, 0, 'x', { alignment: 'fake' as never })).toThrow(RangeError);
    });
  });
});
