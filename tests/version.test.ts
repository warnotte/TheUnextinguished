// The version of the game is the number of commits of the repository, the one GitHub shows: nothing of it is
// kept by hand.
import { describe, expect, it } from 'vitest';
import { writable } from '../src/render/text';
import { VERSION, versionOf } from '../src/version';

describe('the version of the game', () => {
  it('is the number of commits', () => {
    expect(versionOf(38, false)).toBe('V38');
    expect(versionOf(1203, false)).toBe('V1203');
  });

  it('counts the commit being made: a game built from changed files will be the next commit', () => {
    expect(versionOf(38, true)).toBe('V39');
  });

  it('says so where the commits cannot be counted (a copy without its history)', () => {
    expect(versionOf(null, false)).toBe('DEV');
    expect(versionOf(null, true)).toBe('DEV');
  });

  it('can be written with the game\'s letters, whatever it is', () => {
    expect(writable(versionOf(38, true))).toBe(true);
    expect(writable(VERSION)).toBe(true);
  });
});
