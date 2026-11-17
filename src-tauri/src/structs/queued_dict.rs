use std::ptr;

use crate::structs::linked_list::LinkedListCell;

#[derive(Debug)]
pub enum QueueErrors {
    InvalidOperation,
}

#[derive(Debug)]
pub struct QueuedDictionary<K: PartialEq, V> {
    front: *mut LinkedListCell<(K,V)>,
    back: *mut LinkedListCell<(K,V)>,
    count: usize,
}

unsafe impl<K: PartialEq, V> Send for QueuedDictionary<K, V> {}
unsafe impl<K: PartialEq, V> Sync for QueuedDictionary<K, V> {}

impl<K: PartialEq, V> QueuedDictionary<K, V> {
    pub fn new() -> Self {
        Self {
            front: ptr::null_mut(),
            back: ptr::null_mut(),
            count: 0,
        }
    }

    pub fn peek(&mut self) -> Result<&(K, V), QueueErrors> {
        if self.count <= 0 {
            return Err(QueueErrors::InvalidOperation);
        }
        unsafe {
            return Ok(&self.front.as_ref().unwrap().data);
        }
    }

    pub fn enqueue(&mut self, key: K, value: V) -> Result<(), QueueErrors> {
        if self.includes(&key) {
            return Err(QueueErrors::InvalidOperation);
        }
        unsafe {
            let new_ptr = Box::into_raw(Box::new(LinkedListCell::new((key, value))));
            if !self.back.is_null() {
                (*self.back).set_next(new_ptr);
            }
            self.back = new_ptr;
            if self.front.is_null() {
                self.front = new_ptr;
            }
        }
        self.count += 1;
        Ok(())
    }

    pub fn dequeue(&mut self) -> Result<(K,V), QueueErrors> {
        if self.count <= 0 {
            return Err(QueueErrors::InvalidOperation);
        } else {
            unsafe {
                let peeked = Box::from_raw(self.front);
                self.count -= 1;
                if self.count > 0 {
                    // self.front = Box::as_mut_ptr(&mut Box::new(self.front.read().next().unwrap()));
                    self.front = peeked.next().unwrap();
                } else {
                    self.front = ptr::null_mut();
                    self.back = ptr::null_mut();
                }
                return Ok(peeked.data);
            }
        }
    }

    pub fn includes(&mut self, key: &K) -> bool {
        unsafe {
            let mut cell_ptr = self.front;
            if cell_ptr.is_null() {
                return false;
            }
            while let cell = &*cell_ptr && &cell.data.0 != key {
                if let Ok(next_ptr) = cell.next() {
                    cell_ptr = next_ptr;
                } else {
                    return false;
                }
            }
            return !cell_ptr.is_null();
        }
    }

    pub fn get(&self, key: &K) -> Option<&V> {
        unsafe {
            let mut cell_ptr = self.front;
            if cell_ptr.is_null() {
                return None;
            }
            while let cell = &*cell_ptr && &cell.data.0 != key {
                if let Ok(next_ptr) = cell.next() {
                    cell_ptr = next_ptr;
                } else {
                    return None;
                }
            }
            if &(*cell_ptr).data.0 == key {
                return Some(&(*cell_ptr).data.1);
            } else {
                return None;
            }
        }
    }

    pub fn remove(&mut self, key: K) -> bool {
        unsafe {
            let mut cell_ptr = self.front;
            if cell_ptr.is_null() {
                return false;
            }
            if let cell = &*cell_ptr && cell.data.0 == key {
                return if self.dequeue().is_ok() {true} else {false};
            }
            while let cell = &mut *cell_ptr &&
                  let Ok(next_ptr) = cell.next() &&
                  let next = &*next_ptr {
                    if next.data.0 == key {
                        cell.set_next(next.next().unwrap_or(ptr::null_mut()));
                        self.count -= 1;
                        if next_ptr.addr() == self.back.addr() {
                            self.back = ptr::null_mut();
                        }
                        return true;
                    }
                    cell_ptr = next_ptr;
            }

            return false;
        }
    }

    pub fn count(&mut self) -> usize {
        self.count
    }
}

impl<K: PartialEq, V> Drop for QueuedDictionary<K, V> {
    fn drop(&mut self) {
        while self.dequeue().is_ok() {}
    }
}
