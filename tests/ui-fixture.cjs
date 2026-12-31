'use strict';

// Minimal DOM for checking event handlers against the actual Go evaluator.
const assert = require('node:assert/strict');
function fixture(html) {
  const ids = new Map();
  class Element {
    constructor(tag, cls, text) {
      this.tag = tag;
      this.className = cls;
      this.textContent = text || '';
      this.children = [];
      this.attrs = new Map();
      this.listeners = new Map();
      this.dataset = {};
    }
    set id(key) { assert.ok(!ids.has(key),'Duplicate control '+key); this.attrs.set('id', key); ids.set(key, this); }
    get id() { return this.attrs.get('id'); }
    append(...nodes) { this.children.push(...nodes); }
    add(option) { this.append(option); }
    replaceChildren(...nodes) { this.children = nodes; }
    setAttribute(key, value) { this.attrs.set(key, String(value)); }
    getAttribute(key) { return this.attrs.get(key); }
    querySelectorAll(tag) {
      return this.children.flatMap(child => child instanceof Element ?
        [...(child.tag === tag ? [child] : []), ...child.querySelectorAll(tag)] : []);
    }
    addEventListener(key, fn) { this.listeners.set(key, fn); }
    fire(key = 'click') {
      assert.ok(!this.disabled && !this.hidden && this.listeners.has(key),
        'Unavailable ' + key + ' on ' + (this.id || this.textContent));
      this.listeners.get(key)({target:this, currentTarget:this});
    }
    getBoundingClientRect() { return {top:0}; }
    scrollIntoView() { this.scrolled = true; }
    focus() {this.focused=true}
  }
  for (const [, tag, attrs, key] of html.matchAll(/<(\w+)([^>]*\bid="([^"]+)"[^>]*)>/g)) {
    const node = new Element(tag);
    node.id = key;
    node.hidden = /\shidden\b/.test(attrs);
    for (const [, name, value] of attrs.matchAll(/([\w-]+)="([^"]*)"/g)) node.setAttribute(name, value);
  }
  const byId = key => {
    assert.ok(ids.has(key), 'Missing control ' + key);
    return ids.get(key);
  };
  return {byId, el:(...args) => new Element(...args), icon:() => new Element('svg')};
}

module.exports=fixture;
