import { isString, readOwnValue } from '../utils';
import { type PreselectPageAttribute, type PreselectPageValue } from './preselectionConfig';

const MAX_PAGE_ATTRIBUTE_SELECTOR_LENGTH = 200;
const PAGE_ATTRIBUTE_PATTERN = /^data-[a-z0-9_.-]{1,64}$/;
const MAX_PAGE_PATH_SEGMENTS = 8;
const PAGE_PATH_SEGMENT_PATTERN = /^[\w$-]{1,64}$/;
const BARRED_PAGE_PATH_SEGMENTS = ['__proto__', 'constructor', 'prototype'];

export function isPageValuePath(path: unknown): path is string {
  if (!isString(path)) {
    return false;
  }
  const segments = path.split('.');
  return (
    segments.length <= MAX_PAGE_PATH_SEGMENTS &&
    segments.every((segment) => PAGE_PATH_SEGMENT_PATTERN.test(segment) && !BARRED_PAGE_PATH_SEGMENTS.includes(segment))
  );
}

// Own data properties only, so no getter or inherited property runs. A cross-origin frame throws on access.
export function readPageValue(path: string): string | undefined {
  if (!isPageValuePath(path)) {
    return undefined;
  }
  try {
    let value: unknown = window;
    for (const segment of path.split('.')) {
      if (typeof value !== 'object' || value === null) {
        return undefined;
      }
      const descriptor = Object.getOwnPropertyDescriptor(value, segment);
      if (!descriptor || !('value' in descriptor)) {
        return undefined;
      }
      value = descriptor.value;
    }
    if (isString(value)) {
      return value;
    }
    return typeof value === 'number' && Number.isFinite(value) ? String(value) : undefined;
  } catch {
    return undefined;
  }
}

function mapPageValue(values: Record<string, string>, pageValue: string | undefined): string | undefined {
  return pageValue === undefined
    ? undefined
    : (readOwnValue(values, pageValue.trim().toLowerCase()) as string | undefined);
}

export function readPageValueFill({ path, values }: PreselectPageValue): string | undefined {
  return mapPageValue(values, readPageValue(path));
}

// data-* only, so a default can never key on an input's value or another attribute that holds what the shopper typed.
export function isPageAttributeName(attribute: unknown): attribute is string {
  return isString(attribute) && PAGE_ATTRIBUTE_PATTERN.test(attribute);
}

export function isPageAttributeSelector(selector: unknown): selector is string {
  if (!isString(selector) || selector.trim() === '' || selector.length > MAX_PAGE_ATTRIBUTE_SELECTOR_LENGTH) {
    return false;
  }
  try {
    // Parses the selector against an empty fragment, so checking it never touches the page.
    document.createDocumentFragment().querySelector(selector);
    return true;
  } catch {
    return false;
  }
}

export function readPageAttributeFill({ selector, attribute, values }: PreselectPageAttribute): string | undefined {
  if (!isPageAttributeSelector(selector) || !isPageAttributeName(attribute)) {
    return undefined;
  }
  const element = document.querySelector(selector);
  return mapPageValue(values, element ? (element.getAttribute(attribute) ?? undefined) : undefined);
}
