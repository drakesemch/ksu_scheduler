use std::ptr;

use crate::structs::linked_list::LinkedListCell;

#[derive(Debug)]
pub enum QueueErrors {
    InvalidOperation,
}

#[derive(Debug)]
pub struct Queue<T: PartialEq> {
    front: *mut LinkedListCell<T>,
    back: *mut LinkedListCell<T>,
    count: usize,
}

unsafe impl<T: PartialEq> Send for Queue<T> {}
unsafe impl<T: PartialEq> Sync for Queue<T> {}

impl<T: PartialEq> Queue<T> {
    pub fn new() -> Self {
        Self {
            front: ptr::null_mut(),
            back: ptr::null_mut(),
            count: 0,
        }
    }

    pub fn peek(&mut self) -> Result<&T, QueueErrors> {
        if self.count <= 0 {
            return Err(QueueErrors::InvalidOperation);
        }
        unsafe {
            return Ok(&self.front.as_ref().unwrap().data);
        }
    }

    pub fn enqueue(&mut self, data: T) {
        unsafe {
            let new_ptr = Box::into_raw(Box::new(LinkedListCell::new(data)));
            if !self.back.is_null() {
                (*self.back).set_next(new_ptr);
            }
            self.back = new_ptr;
            if self.front.is_null() {
                self.front = new_ptr;
            }
        }
        self.count += 1;
    }

    pub fn dequeue(&mut self) -> Result<T, QueueErrors> {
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

    pub fn includes(&mut self, data: T) -> bool {
        unsafe {
            let mut cell_ptr = self.front;
            if cell_ptr.is_null() {
                return false;
            }
            while let cell = &*cell_ptr && cell.data != data {
                if let Ok(next_ptr) = cell.next() {
                    cell_ptr = next_ptr;
                } else {
                    return false;
                }
            }
            return !cell_ptr.is_null();
        }
    }

    pub fn remove(&mut self, data: T) -> bool {
        unsafe {
            let mut cell_ptr = self.front;
            if cell_ptr.is_null() {
                return false;
            }
            if let cell = &*cell_ptr && cell.data == data {
                return if self.dequeue().is_ok() {true} else {false};
            }
            while let cell = &mut *cell_ptr &&
                  let Ok(next_ptr) = cell.next() &&
                  let next = &*next_ptr {
                    if next.data == data {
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

impl<T: PartialEq> Drop for Queue<T> {
    fn drop(&mut self) {
        while self.dequeue().is_ok() {}
    }
}
