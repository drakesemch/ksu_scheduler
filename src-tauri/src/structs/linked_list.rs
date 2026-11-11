use std::ptr;

#[derive(Debug)]
pub enum LinkedListErrors {
    InvalidOperation,
}

pub struct LinkedListCell<T> {
    pub data: T,
    next: *mut LinkedListCell<T>,
}

impl<T> LinkedListCell<T> {
    pub fn new(data: T) -> Self {
        Self {
            data,
            next: ptr::null_mut(),
        }
    }

    pub fn set_next(&mut self, next_cell: *mut LinkedListCell<T>) {
        self.next = next_cell;
    }

    pub fn next(&self) -> Result<*mut Self, LinkedListErrors> {
        if self.next.is_null() {
            return Err(LinkedListErrors::InvalidOperation);
        } else {
            return Ok(self.next);
        }
    }
}
